package tn.pedago.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.Operation;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.media.Content;
import io.swagger.v3.oas.models.media.MediaType;
import io.swagger.v3.oas.models.media.ObjectSchema;
import io.swagger.v3.oas.models.media.Schema;
import io.swagger.v3.oas.models.media.StringSchema;
import io.swagger.v3.oas.models.headers.Header;
import io.swagger.v3.oas.models.responses.ApiResponse;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {
    private static final Map<String, String> ERROR_RESPONSES = errorResponses();

    @Bean
    OpenAPI pedagoOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("Pedago API")
                        .version("1.0.0")
                        .description("""
                                API for the Pedago teaching assistant. Error responses use the documented
                                ApiErrorResponse format. Error statuses are listed when relevant to an
                                operation; not every status applies to every endpoint. Authenticated endpoints
                                use the HTTP-only `pedago_session` cookie.
                                """))
                .components(new Components()
                        .addSecuritySchemes("PedagoSession", new SecurityScheme()
                                .type(SecurityScheme.Type.APIKEY)
                                .in(SecurityScheme.In.COOKIE)
                                .name("pedago_session")
                                .description("HTTP-only session cookie set by signup and login."))
                        .addSchemas("ApiErrorResponse", errorSchema()));
    }

    @Bean
    OpenApiCustomizer apiErrorResponses() {
        return openApi -> {
            if (openApi.getComponents() == null) openApi.setComponents(new Components());
            openApi.getComponents().addSchemas("ApiErrorResponse", errorSchema());
            if (openApi.getPaths() == null) return;
            openApi.getPaths().forEach((path, pathItem) -> {
                for (Operation operation : pathItem.readOperations()) {
                    if (!path.equals("/health") && !path.startsWith("/v3/api-docs")
                            && !path.startsWith("/swagger-ui")) {
                        ERROR_RESPONSES.forEach((code, description) ->
                                operation.getResponses().putIfAbsent(code, errorResponse(description)));
                    }
                    if (requiresSession(path)) {
                        operation.addSecurityItem(new SecurityRequirement().addList("PedagoSession"));
                    }
                }
            });
        };
    }

    private static ObjectSchema errorSchema() {
        StringSchema errorCode = new StringSchema();
        errorCode.setDescription("Stable machine-readable code; use the HTTP status for broad error handling.");
        errorCode.setExample("VALIDATION_ERROR");
        errorCode.setEnum(java.util.List.of(
                "VALIDATION_ERROR", "BAD_REQUEST_ERROR", "UNAUTHORIZED_ERROR", "PAYMENT_REQUIRED_ERROR",
                "FORBIDDEN_ERROR", "NOT_FOUND_ERROR", "METHOD_NOT_ALLOWED_ERROR", "NOT_ACCEPTABLE_ERROR",
                "CONFLICT", "CONFLICT_ERROR", "PAYLOAD_TOO_LARGE_ERROR", "UNSUPPORTED_MEDIA_TYPE_ERROR",
                "UNPROCESSABLE_ENTITY_ERROR", "TOO_MANY_REQUESTS_ERROR", "SERVICE_UNAVAILABLE_ERROR",
                "INTERNAL_SERVER_ERROR"));
        ObjectSchema errorSchema = new ObjectSchema();
        errorSchema.addProperty("error_code", errorCode);
        errorSchema.addProperty("message", new StringSchema().description("Human-readable explanation."));
        errorSchema.addProperty("hint", new StringSchema().description("Suggested next step."));
        errorSchema.addProperty("request_id", new StringSchema()
                .description("Request identifier, also returned in the X-Request-ID response header."));
        errorSchema.addProperty("detail", new StringSchema().description("Detailed message; currently matches message."));
        errorSchema.addProperty("timestamp", new StringSchema().format("date-time")
                .description("UTC time when the error response was generated."));
        errorSchema.setRequired(java.util.List.of(
                "error_code", "message", "hint", "request_id", "detail", "timestamp"));
        return errorSchema;
    }

    private static ApiResponse errorResponse(String description) {
        return new ApiResponse()
                .description(description)
                .content(new Content().addMediaType("application/json", new MediaType()
                        .schema(new Schema<>().$ref("#/components/schemas/ApiErrorResponse"))))
                .addHeaderObject("X-Request-ID", new Header()
                        .description("Request correlation identifier.")
                        .schema(new StringSchema()));
    }

    private static boolean requiresSession(String path) {
        return path.equals("/api/auth/me") || path.equals("/auth/me")
                || path.startsWith("/api/auth/email-verification")
                || path.startsWith("/api/account")
                || path.startsWith("/api/agent")
                || path.startsWith("/api/library")
                || path.startsWith("/api/curriculum")
                || path.startsWith("/api/feedback/admin");
    }

    private static Map<String, String> errorResponses() {
        Map<String, String> responses = new LinkedHashMap<>();
        responses.put("400", "BAD_REQUEST_ERROR: malformed body, invalid parameter, or a request-specific rule failed.");
        responses.put("401", "UNAUTHORIZED_ERROR: session is missing/expired or a webhook signature is invalid.");
        responses.put("402", "PAYMENT_REQUIRED_ERROR: the account does not have enough credits.");
        responses.put("403", "FORBIDDEN_ERROR: the account is not permitted to perform this operation.");
        responses.put("404", "NOT_FOUND_ERROR: the requested resource or payment provider was not found.");
        responses.put("405", "METHOD_NOT_ALLOWED_ERROR: the HTTP method is not supported for this endpoint.");
        responses.put("406", "NOT_ACCEPTABLE_ERROR: the requested response media type is unavailable.");
        responses.put("409", "CONFLICT or CONFLICT_ERROR: data or an idempotency/event key conflicts with existing state.");
        responses.put("413", "PAYLOAD_TOO_LARGE_ERROR: the request or uploaded file exceeds its size limit.");
        responses.put("415", "UNSUPPORTED_MEDIA_TYPE_ERROR: the uploaded file type is not supported.");
        responses.put("422", "VALIDATION_ERROR or UNPROCESSABLE_ENTITY_ERROR: fields or business rules are invalid.");
        responses.put("429", "TOO_MANY_REQUESTS_ERROR: the endpoint's rate limit has been exceeded.");
        responses.put("500", "INTERNAL_SERVER_ERROR: unexpected failure; use request_id when contacting support.");
        responses.put("503", "SERVICE_UNAVAILABLE_ERROR: a required service is unavailable.");
        return Map.copyOf(responses);
    }
}
