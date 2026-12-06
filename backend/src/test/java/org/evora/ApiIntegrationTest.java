package org.evora;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest @AutoConfigureMockMvc
class ApiIntegrationTest {
    @Autowired MockMvc mvc;
    static final String VALID="{\"datasetId\":\"gwalior-demo-v1\",\"stationCount\":5,\"minimumSpacingKm\":2,\"profile\":\"balanced\",\"sensitivity\":true}";
    @Test void validReportAndMetadata() throws Exception {
        mvc.perform(get("/api/v1/dataset")).andExpect(status().isOk()).andExpect(jsonPath("$.dataClass").value("DEMONSTRATION")).andExpect(jsonPath("$.sites.length()").value(16));
        mvc.perform(post("/api/v1/analysis").contentType(MediaType.APPLICATION_JSON).content(VALID))
            .andExpect(status().isOk()).andExpect(jsonPath("$.exact.objective.count").value(5))
            .andExpect(jsonPath("$.sensitivity.scenarioCount").value(8)).andExpect(jsonPath("$.dataset.sha256").isNotEmpty());
    }
    @Test void rejectsInvalidMissingUnknownAndMalformedInputs() throws Exception {
        for(String body:new String[]{"{}",VALID.replace("\"stationCount\":5","\"stationCount\":0"),VALID.replace("\"minimumSpacingKm\":2","\"minimumSpacingKm\":-1"),VALID.replace("\"stationCount\":5","\"stationCount\":5.5"),VALID.replace("balanced","unknown"),VALID.replace("gwalior-demo-v1","missing"),VALID.replace("\"stationCount\":5","\"stationCount\":\"5\""),VALID.replace("\"stationCount\":5","\"stationCount\":null"),VALID.replace("true}","true,\"extra\":1}"),"not-json"})
            mvc.perform(post("/api/v1/analysis").contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isBadRequest());
    }
    @Test void bodySizeIsBounded() throws Exception {
        mvc.perform(post("/api/v1/analysis").contentType(MediaType.APPLICATION_JSON).content(" ".repeat(17000))).andExpect(status().isPayloadTooLarge());
    }
    @Test void methodAndMediaTypeAreEnforced() throws Exception {
        mvc.perform(get("/api/v1/analysis")).andExpect(status().isMethodNotAllowed());
        mvc.perform(post("/api/v1/analysis").contentType(MediaType.TEXT_PLAIN).content(VALID)).andExpect(status().isUnsupportedMediaType());
    }
}
