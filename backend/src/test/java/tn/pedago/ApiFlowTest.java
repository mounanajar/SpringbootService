package tn.pedago;

import static org.hamcrest.Matchers.equalTo;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockCookie;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tn.pedago.service.GeminiDraftService;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ApiFlowTest {
    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private GeminiDraftService aiDraftService;

    @Test
    void openApiDocumentsErrorPayloadsAndSessionAuthentication() throws Exception {
        mvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.info.title", equalTo("Pedago API")))
                .andExpect(jsonPath("$.components.schemas.ApiErrorResponse.properties.error_code").exists())
                .andExpect(jsonPath("$.components.schemas.ApiErrorResponse.properties.error_code.enum",
                        org.hamcrest.Matchers.hasItem("VALIDATION_ERROR")))
                .andExpect(jsonPath("$.components.schemas.ApiErrorResponse.properties.request_id").exists())
                .andExpect(jsonPath("$.components.schemas.SignupRequest.properties.display_name").exists())
                .andExpect(jsonPath("$.paths['/api/account'].get.responses['401'].content['application/json'].schema.$ref",
                        equalTo("#/components/schemas/ApiErrorResponse")))
                .andExpect(jsonPath("$.paths['/api/account'].get.responses['402']").exists())
                .andExpect(jsonPath("$.paths['/api/account'].get.security[0].PedagoSession").exists())
                .andExpect(jsonPath("$.paths['/api/auth/signup'].post.responses['422']").exists());
    }

    @Test
    void malformedJsonReturnsTheDocumentedErrorShape() throws Exception {
        mvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{invalid-json"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error_code", equalTo("BAD_REQUEST_ERROR")))
                .andExpect(jsonPath("$.request_id").isNotEmpty())
                .andExpect(jsonPath("$.timestamp").isNotEmpty())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.header()
                        .exists("X-Request-ID"));
    }

    @Test
    void signupLoginAccountAndDraftAreCompatibleWithExistingFrontend() throws Exception {
        when(aiDraftService.generate(any(), any(), any()))
                .thenReturn("# Fractions\n\nAI-generated teaching draft.");
        when(aiDraftService.refine(anyString(), anyString(), anyString(), anyString(), any()))
                .thenReturn("# Fractions\n\nAI-revised teaching draft with an example.");
        when(aiDraftService.chat(any(), anyString(), anyString(), any(), any()))
                .thenReturn("Let's build this explanation together.");
        String email = "teacher-" + UUID.randomUUID() + "@example.tn";
        String signup = """
                {
                  "email":"%s",
                  "password":"Secure-test-password-2026",
                  "display_name":"Teacher",
                  "role_type":"instituteur",
                  "cycle":"primary",
                  "grade":"6",
                  "subject":"Mathematics",
                  "preferred_language":"en"
                }
                """.formatted(email);
        MvcResult signupResult = mvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON).content(signup))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.display_name", equalTo("Teacher")))
                .andExpect(cookie().exists("pedago_session"))
                .andReturn();
        String token = signupResult.getResponse().getCookie("pedago_session").getValue();
        MockCookie session = new MockCookie("pedago_session", token);
        mvc.perform(get("/api/account").cookie(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.credits_remaining", equalTo(50)))
                .andExpect(jsonPath("$.user.email", equalTo(email)));
        mvc.perform(get("/api/account/overview").cookie(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.account.credits_remaining", equalTo(50)))
                .andExpect(jsonPath("$.usage").isArray())
                .andExpect(jsonPath("$.referrals").isArray());

        String key = UUID.randomUUID().toString();
        String draft = """
                {
                  "task":"explanation",
                  "topic":"Fractions",
                  "objectives":["Compare fractions"],
                  "duration_minutes":50,
                  "language":"en",
                  "exam_track":"none",
                  "total_points":20,
                  "idempotency_key":"%s"
                }
                """.formatted(key);
        MvcResult first = mvc.perform(post("/api/agent/draft")
                        .cookie(session).header("Idempotency-Key", key)
                        .contentType(MediaType.APPLICATION_JSON).content(draft))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.document.document_type", equalTo("explanation")))
                .andExpect(jsonPath("$.generation_mode", equalTo("gemini")))
                .andReturn();
        String id = com.jayway.jsonpath.JsonPath.read(first.getResponse().getContentAsString(), "$.document.id");
        MvcResult replay = mvc.perform(post("/api/agent/draft")
                        .cookie(session).header("Idempotency-Key", key)
                        .contentType(MediaType.APPLICATION_JSON).content(draft))
                .andExpect(status().isOk())
                .andReturn();
        org.junit.jupiter.api.Assertions.assertEquals(id,
                com.jayway.jsonpath.JsonPath.read(replay.getResponse().getContentAsString(), "$.document.id"));

        String refineKey = UUID.randomUUID().toString();
        String refine = """
                {
                  "document_id":"%s",
                  "current_content":"# Fractions",
                  "instruction":"Add a concrete example",
                  "language":"en",
                  "idempotency_key":"%s"
                }
                """.formatted(id, refineKey);
        MvcResult refined = mvc.perform(post("/api/agent/refine")
                        .cookie(session).header("Idempotency-Key", refineKey)
                        .contentType(MediaType.APPLICATION_JSON).content(refine))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.document.version", equalTo(2)))
                .andExpect(jsonPath("$.content", equalTo("# Fractions\n\nAI-revised teaching draft with an example.")))
                .andReturn();
        String refinedId = com.jayway.jsonpath.JsonPath.read(refined.getResponse().getContentAsString(), "$.document.id");
        MvcResult refineReplay = mvc.perform(post("/api/agent/refine")
                        .cookie(session).header("Idempotency-Key", refineKey)
                        .contentType(MediaType.APPLICATION_JSON).content(refine))
                .andExpect(status().isOk())
                .andReturn();
        org.junit.jupiter.api.Assertions.assertEquals(refinedId,
                com.jayway.jsonpath.JsonPath.read(refineReplay.getResponse().getContentAsString(), "$.document.id"));

        String chatKey = UUID.randomUUID().toString();
        String chat = """
                {
                  "messages":[{"role":"user","content":"Help me explain fractions to my class"}],
                  "intent":"explanation",
                  "language":"en",
                  "idempotency_key":"%s"
                }
                """.formatted(chatKey);
        MvcResult chatResult = mvc.perform(post("/api/agent/chat")
                        .cookie(session).header("Idempotency-Key", chatKey)
                        .contentType(MediaType.APPLICATION_JSON).content(chat))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.answer", equalTo("Let's build this explanation together.")))
                .andExpect(jsonPath("$.curriculum_grounded", equalTo(false)))
                .andReturn();
        String responseId = com.jayway.jsonpath.JsonPath.read(chatResult.getResponse().getContentAsString(), "$.response_id");
        MvcResult chatReplay = mvc.perform(post("/api/agent/chat")
                        .cookie(session).header("Idempotency-Key", chatKey)
                        .contentType(MediaType.APPLICATION_JSON).content(chat))
                .andExpect(status().isOk())
                .andReturn();
        org.junit.jupiter.api.Assertions.assertEquals(responseId,
                com.jayway.jsonpath.JsonPath.read(chatReplay.getResponse().getContentAsString(), "$.response_id"));
        mvc.perform(get("/api/account").cookie(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.credits_remaining", equalTo(47)));
    }

    @Test
    void assessmentTotalsAreValidated() throws Exception {
        mvc.perform(post("/api/agent/assessment/validate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "title":"Fractions",
                                  "language":"en",
                                  "total_points":20,
                                  "questions":[{"prompt":"Calculate","points":5,"correction":""}]
                                }
                                """))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.error_code", equalTo("UNPROCESSABLE_ENTITY_ERROR")))
                .andExpect(jsonPath("$.request_id").isNotEmpty())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.header()
                        .exists("X-Request-ID"));
    }

    @Test
    void assignmentsSwitchContextAndOwnCustomCurriculumUnits() throws Exception {
        String email = "assignment-" + UUID.randomUUID() + "@example.tn";
        MvcResult signup = mvc.perform(post("/api/auth/signup")
                        .with(request -> { request.setRemoteAddr("192.0.2.10"); return request; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email":"%s",
                                  "password":"Secure-test-password-2026",
                                  "display_name":"Teacher",
                                  "role_type":"instituteur",
                                  "cycle":"primary",
                                  "grade":"3",
                                  "subject":"العربية",
                                  "preferred_language":"ar"
                                }
                                """.formatted(email)))
                .andExpect(status().isCreated()).andReturn();
        MockCookie session = new MockCookie("pedago_session",
                signup.getResponse().getCookie("pedago_session").getValue());
        mvc.perform(get("/api/account/assignments").cookie(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.assignments.length()", equalTo(1)))
                .andExpect(jsonPath("$.assignments[0].active", equalTo(true)));

        MvcResult created = mvc.perform(post("/api/account/assignments")
                        .cookie(session).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"role_type":"professeur","cycle":"middle","grade":"7",
                                 "track":"general","subject":"Sciences","preferred_language":"fr"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active", equalTo(false)))
                .andReturn();
        String assignmentId = com.jayway.jsonpath.JsonPath.read(
                created.getResponse().getContentAsString(), "$.id");
        mvc.perform(patch("/api/account/assignments/{id}/active", assignmentId).cookie(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active", equalTo(true)));
        mvc.perform(get("/api/account").cookie(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.cycle", equalTo("middle")))
                .andExpect(jsonPath("$.user.grade", equalTo("7")))
                .andExpect(jsonPath("$.user.subject", equalTo("Sciences")));

        mvc.perform(post("/api/curriculum/custom-units").cookie(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"assignment_id":"%s","trimester":"T2","title":"Custom science unit"}
                                """.formatted(assignmentId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.custom", equalTo(true)));
        mvc.perform(get("/api/curriculum/units").cookie(session)
                        .param("assignment_id", assignmentId).param("trimester", "T2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.custom_units[0].title", equalTo("Custom science unit")));
    }

    @Test
    void surgicalPatchCreatesOneVersionWithoutReplacingTheWholeDraft() throws Exception {
        when(aiDraftService.patchItem(anyString(), anyString(), anyString(), anyString(), any()))
                .thenReturn("Fractions are parts of a whole.");
        String email = "patch-" + UUID.randomUUID() + "@example.tn";
        MvcResult signup = mvc.perform(post("/api/auth/signup")
                        .with(request -> { request.setRemoteAddr("192.0.2.11"); return request; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"Secure-test-password-2026","display_name":"Teacher",
                                 "role_type":"instituteur","cycle":"primary","grade":"3","subject":"Mathematics",
                                 "preferred_language":"en"}
                                """.formatted(email)))
                .andExpect(status().isCreated()).andReturn();
        MockCookie session = new MockCookie("pedago_session",
                signup.getResponse().getCookie("pedago_session").getValue());
        MvcResult original = mvc.perform(post("/api/library").cookie(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"Fractions","document_type":"lesson","language":"en",
                                 "content":"# Fractions\\n\\nFractions are parts.\\n\\nReview the example."}
                                """))
                .andExpect(status().isCreated()).andReturn();
        String documentId = com.jayway.jsonpath.JsonPath.read(
                original.getResponse().getContentAsString(), "$.id");
        String key = UUID.randomUUID().toString();
        mvc.perform(patch("/api/agent/patch-item").cookie(session)
                        .header("Idempotency-Key", key).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"document_id":"%s","item_type":"paragraph","item_text":"Fractions are parts.",
                                 "instruction":"Clarify the idea","language":"en","idempotency_key":"%s"}
                                """.formatted(documentId, key)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.document.version", equalTo(2)))
                .andExpect(jsonPath("$.content", equalTo(
                        String.join("\n", "# Fractions", "", "Fractions are parts of a whole.", "", "Review the example."))));
    }

    @Test
    void libraryRevisionsAndDocxExportAreTenantScoped() throws Exception {
        String email = "library-" + UUID.randomUUID() + "@example.tn";
        MvcResult signup = mvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email":"%s",
                                  "password":"Secure-test-password-2026",
                                  "display_name":"Teacher",
                                  "role_type":"instituteur",
                                  "cycle":"primary",
                                  "grade":"6",
                                  "subject":"Mathematics",
                                  "preferred_language":"en"
                                }
                                """.formatted(email)))
                .andExpect(status().isCreated()).andReturn();
        MockCookie session = new MockCookie("pedago_session",
                signup.getResponse().getCookie("pedago_session").getValue());
        MvcResult created = mvc.perform(post("/api/library")
                        .cookie(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "title":"My lesson",
                                  "document_type":"lesson",
                                  "language":"en",
                                  "content":"Learning objective: compare fractions. Support and enrichment tasks."
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.version", equalTo(1)))
                .andReturn();
        String documentId = com.jayway.jsonpath.JsonPath.read(
                created.getResponse().getContentAsString(), "$.id");
        MvcResult revision = mvc.perform(post("/api/library/" + documentId + "/versions")
                        .cookie(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"content":"Updated lesson content", "reason":"Teacher edit"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.version", equalTo(2)))
                .andReturn();
        String versionId = com.jayway.jsonpath.JsonPath.read(revision.getResponse().getContentAsString(), "$.id");
        mvc.perform(get("/api/library/" + documentId + "/diff").param("version", "2").cookie(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.proposed", equalTo("Updated lesson content")));
        mvc.perform(get("/api/library/" + versionId + "/export.docx").cookie(session))
                .andExpect(status().isOk())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.content()
                        .contentType("application/vnd.openxmlformats-officedocument.wordprocessingml.document"));
    }

    @Test
    void assessmentVariantsAreIdempotentAndChargeOnlyOnce() throws Exception {
        String email = "variants-" + UUID.randomUUID() + "@example.tn";
        MvcResult signup = mvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email":"%s",
                                  "password":"Secure-test-password-2026",
                                  "display_name":"Teacher",
                                  "role_type":"instituteur",
                                  "cycle":"primary",
                                  "grade":"6",
                                  "subject":"Mathematics",
                                  "preferred_language":"en"
                                }
                                """.formatted(email)))
                .andExpect(status().isCreated()).andReturn();
        MockCookie session = new MockCookie("pedago_session",
                signup.getResponse().getCookie("pedago_session").getValue());
        String key = UUID.randomUUID().toString();
        String payload = """
                {
                  "title":"Fractions",
                  "language":"en",
                  "total_points":20,
                  "questions":[
                    {"prompt":"Question A","points":5,"correction":"Answer A"},
                    {"prompt":"Question B","points":5,"correction":"Answer B"},
                    {"prompt":"Question C","points":5,"correction":"Answer C"},
                    {"prompt":"Question D","points":5,"correction":"Answer D"}
                  ]
                }
                """;
        String first = mvc.perform(post("/api/agent/assessment/variants").param("count", "3")
                        .cookie(session).header("Idempotency-Key", key)
                        .contentType(MediaType.APPLICATION_JSON).content(payload))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String replay = mvc.perform(post("/api/agent/assessment/variants").param("count", "3")
                        .cookie(session).header("Idempotency-Key", key)
                        .contentType(MediaType.APPLICATION_JSON).content(payload))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        Object firstIds = com.jayway.jsonpath.JsonPath.read(first, "$.variants[*].id");
        Object replayIds = com.jayway.jsonpath.JsonPath.read(replay, "$.variants[*].id");
        org.junit.jupiter.api.Assertions.assertEquals(firstIds, replayIds);
        mvc.perform(get("/api/account").cookie(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.credits_remaining", equalTo(47)));
    }

    @Test
    void paymentWebhookRequiresSignatureAndProcessesEventsOnce() throws Exception {
        String email = "billing-" + UUID.randomUUID() + "@example.tn";
        MvcResult signup = mvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email":"%s",
                                  "password":"Secure-test-password-2026",
                                  "display_name":"Teacher",
                                  "role_type":"instituteur",
                                  "cycle":"primary",
                                  "grade":"6",
                                  "subject":"Mathematics",
                                  "preferred_language":"en"
                                }
                                """.formatted(email)))
                .andExpect(status().isCreated()).andReturn();
        MockCookie session = new MockCookie("pedago_session",
                signup.getResponse().getCookie("pedago_session").getValue());
        String userId = com.jayway.jsonpath.JsonPath.read(signup.getResponse().getContentAsString(), "$.id");
        String body = """
                {"event_id":"event-%s","event_type":"payment.succeeded","user_id":"%s","subscription_status":"quarterly","credit_grant":25}
                """.formatted(UUID.randomUUID(), userId).trim();
        mvc.perform(post("/api/webhooks/konnect")
                        .contentType(MediaType.APPLICATION_JSON)
                        .header("X-Pedago-Signature", "sha256=bad")
                        .content(body))
                .andExpect(status().isUnauthorized());
        String signature = signature(body.getBytes(StandardCharsets.UTF_8));
        mvc.perform(post("/api/webhooks/konnect")
                        .contentType(MediaType.APPLICATION_JSON)
                        .header("X-Pedago-Signature", signature)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", equalTo("processed")));
        mvc.perform(post("/api/webhooks/konnect")
                        .contentType(MediaType.APPLICATION_JSON)
                        .header("X-Pedago-Signature", signature)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", equalTo("already_processed")));
        mvc.perform(get("/api/account").cookie(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.credits_remaining", equalTo(75)));
    }

    private String signature(byte[] body) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(
                "test-payment-secret-with-at-least-32-characters".getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return HexFormat.of().formatHex(mac.doFinal(body));
    }
}
