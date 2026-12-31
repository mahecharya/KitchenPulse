package np.kitchenpulse;

import java.math.BigDecimal;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import static org.junit.jupiter.api.Assertions.*;

class ProcessLedgerTest {
    private static String event(String operation, String source) {
        return """
            {"op":"%s","after":{"movement_id":901,"ingredient_id":31,
             "quantity_delta":"-250.125","occurred_at":"2026-12-31T12:00:00+05:45",
             "%s":78}}
            """.formatted(operation, source);
    }

    @ParameterizedTest
    @CsvSource({"receipt_id,receipt", "input_id,input", "batch_id,batch",
                "order_item_id,sale", "count_id,count", "waste_id,waste"})
    void identifiesAllSources(String field, String kind) throws Exception {
        var row = ProcessLedger.decode(event("c", field));
        assertEquals(kind, row.kind);
        assertEquals(78, row.source_id);
        assertEquals(901, row.movement_id);
        assertEquals(31, row.ingredient_id);
    }

    @Test
    void snapshotPreservesQuantityAndKathmanduTime() throws Exception {
        var row = ProcessLedger.decode(event("r", "order_item_id"));
        assertEquals(new BigDecimal("-250.125"), row.delta);
        assertEquals(Instant.parse("2026-12-31T06:15:00Z").toEpochMilli(), row.event_ms);
    }

    @Test
    void rejectsNonLedgerChanges() {
        assertThrows(IllegalArgumentException.class, () -> ProcessLedger.decode(event("u","input_id")));
        assertThrows(IllegalArgumentException.class, () -> ProcessLedger.decode(event("d","input_id")));
        assertThrows(IllegalArgumentException.class, () -> ProcessLedger.decode(event("c","unknown")));
    }
}
