package np.kitchenpulse;

import java.time.Duration;
import java.util.Properties;
import org.apache.flink.api.common.eventtime.WatermarkStrategy;
import org.apache.flink.api.common.serialization.SimpleStringSchema;
import org.apache.flink.cdc.connectors.postgres.source.PostgresSourceBuilder;
import org.apache.flink.cdc.debezium.JsonDebeziumDeserializationSchema;
import org.apache.flink.connector.base.DeliveryGuarantee;
import org.apache.flink.connector.kafka.sink.KafkaRecordSerializationSchema;
import org.apache.flink.connector.kafka.sink.KafkaSink;
import org.apache.flink.streaming.api.environment.StreamExecutionEnvironment;

public class Capture {
    static final String TOPIC = "inventory.movements.v1";
    static final String BROKER = "kafka:9092";

    public static void main(String[] args) throws Exception {
        var env = StreamExecutionEnvironment.getExecutionEnvironment();
        env.enableCheckpointing(10000);
        var options = new Properties();
        options.setProperty("publication.name", "pulse_ledger");
        options.setProperty("publication.autocreate.mode", "disabled");
        options.setProperty("decimal.handling.mode", "string");
        var ledger = PostgresSourceBuilder.PostgresIncrementalSource.<String>builder()
            .hostname("postgres").port(5432).database("kitchenpulse")
            .username("pulse_cdc").password(System.getenv("CDC_PASSWORD"))
            .schemaList("public").tableList("public.inventory_movements")
            .slotName("pulse_movements").decodingPluginName("pgoutput")
            .heartbeatInterval(Duration.ofSeconds(10)).debeziumProperties(options)
            .deserializer(new JsonDebeziumDeserializationSchema()).build();

        var sink = KafkaSink.<String>builder().setBootstrapServers(BROKER)
            .setDeliveryGuarantee(DeliveryGuarantee.AT_LEAST_ONCE)
            .setRecordSerializer(KafkaRecordSerializationSchema.builder()
                .setTopic(TOPIC).setValueSerializationSchema(new SimpleStringSchema()).build())
            .build();
        env.fromSource(ledger, WatermarkStrategy.noWatermarks(), "PostgreSQL ledger")
            .uid("ledger").sinkTo(sink).name("Kafka movement envelopes").uid("publish");
        env.execute("KitchenPulse | Capture");
    }
}
