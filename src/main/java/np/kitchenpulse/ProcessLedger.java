package np.kitchenpulse;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.net.URI;
import java.net.http.*;
import java.time.*;
import java.util.*;
import org.apache.flink.api.common.eventtime.WatermarkStrategy;
import org.apache.flink.api.common.serialization.SimpleStringSchema;
import org.apache.flink.connector.kafka.source.KafkaSource;
import org.apache.flink.connector.kafka.source.enumerator.initializer.OffsetsInitializer;
import org.apache.flink.streaming.api.environment.StreamExecutionEnvironment;
import org.apache.flink.streaming.api.functions.sink.RichSinkFunction;
import org.apache.flink.streaming.api.functions.windowing.ProcessWindowFunction;
import org.apache.flink.streaming.api.windowing.assigners.TumblingEventTimeWindows;
import org.apache.flink.streaming.api.windowing.windows.TimeWindow;
import org.apache.flink.util.Collector;

public class ProcessLedger {
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final Map<String,String> TYPES = Map.of(
        "receipt_id","receipt", "input_id","input", "batch_id","batch",
        "order_item_id","sale", "count_id","count", "waste_id","waste");

    public static class Movement {
        public long movement_id, source_id, event_ms;
        public int ingredient_id;
        public String kind;
        public BigDecimal delta;
    }

    static Movement decode(String record) throws Exception {
        JsonNode envelope = JSON.readTree(record);
        if (!Set.of("r","c").contains(envelope.required("op").asText()))
            throw new IllegalArgumentException("Unexpected ledger mutation");
        JsonNode row = envelope.required("after");
        Movement m = new Movement();
        m.movement_id = row.required("movement_id").asLong();
        m.ingredient_id = row.required("ingredient_id").asInt();
        m.delta = new BigDecimal(row.required("quantity_delta").asText());
        m.event_ms = Instant.parse(row.required("occurred_at").asText()).toEpochMilli();
        for (var field : TYPES.entrySet()) {
            if (row.hasNonNull(field.getKey())) {
                m.kind = field.getValue();
                m.source_id = row.get(field.getKey()).asLong();
                return m;
            }
        }
        throw new IllegalArgumentException("Missing movement source");
    }

    // All events reach durable analytics, even when too late for the live window.
    static class WriteEvents extends RichSinkFunction<Movement> {
        private transient HttpClient client;
        public void invoke(Movement event, Context context) throws Exception {
            if (client == null) client = HttpClient.newHttpClient();
            var request = HttpRequest.newBuilder(URI.create(
                    "http://clickhouse:8123/?query=INSERT%20INTO%20kitchen.events%20FORMAT%20JSONEachRow"))
                .timeout(Duration.ofSeconds(15))
                .header("X-ClickHouse-User","stream_writer")
                .header("X-ClickHouse-Key",System.getenv("CH_PASSWORD"))
                .POST(HttpRequest.BodyPublishers.ofString(JSON.writeValueAsString(event))).build();
            var result = client.send(request, HttpResponse.BodyHandlers.ofString());
            if (result.statusCode() != 200) throw new IllegalStateException(result.body());
        }
    }

    static class Demand extends ProcessWindowFunction<Movement,String,Integer,TimeWindow> {
        public void process(Integer id, Context ctx, Iterable<Movement> items, Collector<String> out) {
            var seen = new HashSet<Long>();
            var used = BigDecimal.ZERO;
            for (var m : items) if (seen.add(m.movement_id)) used = used.subtract(m.delta);
            out.collect("minute=" + Instant.ofEpochMilli(ctx.window().getStart())
                + " ingredient=" + id + " consumed=" + used);
        }
    }

    public static void main(String[] args) throws Exception {
        var env = StreamExecutionEnvironment.getExecutionEnvironment();
        env.enableCheckpointing(10000);
        var source = KafkaSource.<String>builder().setBootstrapServers(Capture.BROKER)
            .setTopics(Capture.TOPIC).setGroupId("kitchen-analytics")
            .setStartingOffsets(OffsetsInitializer.earliest())
            .setValueOnlyDeserializer(new SimpleStringSchema()).build();
        var stream = env.fromSource(source, WatermarkStrategy.noWatermarks(), "Kafka ledger")
            .uid("read").map(ProcessLedger::decode).name("Validate and classify").uid("decode")
            .assignTimestampsAndWatermarks(WatermarkStrategy.<Movement>forBoundedOutOfOrderness(
                Duration.ofSeconds(5)).withTimestampAssigner((m, previous) -> m.event_ms));
        stream.addSink(new WriteEvents()).name("ClickHouse events").uid("persist");
        stream.filter(m -> "sale".equals(m.kind)).keyBy(m -> m.ingredient_id)
            .window(TumblingEventTimeWindows.of(Duration.ofMinutes(1)))
            .process(new Demand()).uid("demand").print("Sale demand");
        env.execute("KitchenPulse | Analytics");
    }
}
