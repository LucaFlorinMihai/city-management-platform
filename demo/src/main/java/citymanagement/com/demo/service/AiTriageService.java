package citymanagement.com.demo.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;
import org.springframework.aop.support.AopUtils;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationContext;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.lang.reflect.Method;
import java.lang.reflect.Parameter;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.HashMap;
import java.util.Map;

@Service
public class AiTriageService {

    private final ApplicationContext applicationContext;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    @Value("${spring.ai.openai.api-key:sk-not-configured}")
    private String openAiApiKey;

    private record ToolTarget(Object bean, Method method) {}

  public AiTriageService(ApplicationContext applicationContext) {
        this.applicationContext = applicationContext;
        this.objectMapper = new ObjectMapper().findAndRegisterModules();
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(15))
                .build();
    }
    
    public boolean isConfigured() {
        return openAiApiKey != null
                && !openAiApiKey.isBlank()
                && !openAiApiKey.equals("sk-not-configured");
    }

   @Async
    public void classifyIncidentAsync(Long incidentId) {
        if (!isConfigured() || incidentId == null) {
            return;
        }
        try {
            String sys = "Esti dispecerul AI al Primariei Cluj-Napoca. Foloseste exclusiv uneltele furnizate pentru a citi sesizarile, categoriile si departamentele active si pentru a repartiza sesizarile neclasificate. Daca sesizarea nu are coordonate (latitude/longitude sunt null), extrage strada, zona sau reperul din Cluj-Napoca mentionat in titlu/descriere si trimite-l in locationQuery (ex: 'Strada Horea, Cluj-Napoca'). Raspunde concis in limba romana.";
            String prompt = "Analizeaza sesizarea cu ID-ul " + incidentId
                    + " folosind uneltele disponibile, alege categoria potrivita, extrage strada/reperul in locationQuery daca lipsesc coordonatele si aloca sesizarea catre departamentul activ corespunzator.";
            runOpenAiWithMcpTools(sys, prompt);
        } catch (Exception e) {
            System.err.println("Eroare auto-clasificare AI pentru incidentul " + incidentId + ": " + e.getMessage());
        }
    }

    public String classifyAllUnclassified() {
        if (!isConfigured()) {
            throw new IllegalStateException("Cheia OPENAI_API_KEY nu este configurata pe server.");
        }
        String sys = "Esti dispecerul AI al Primariei Cluj-Napoca. Foloseste exclusiv uneltele furnizate pentru a citi sesizarile, categoriile si departamentele active si pentru a repartiza sesizarile neclasificate. Daca o sesizare are latitude/longitude null, extrage strada sau reperul din Cluj-Napoca in locationQuery (ex: 'Strada Observatorului, Cluj-Napoca'). Raspunde concis in limba romana.";
        String prompt = "Verifica toate sesizarile care nu au categorie sau departament alocat, clasifica-le in categoria corecta, completeaza locationQuery daca nu au coordonate si repartizeaza-le catre departamentele active potrivite folosind uneltele disponibile. Raspunde printr-un rezumat scurt in limba romana cu actiunile facute.";
        return runOpenAiWithMcpTools(sys, prompt);
    }

    public String classifyAllUnclassifiedIncidents() {
        return classifyAllUnclassified();
    }

    public String askAdminQuestion(String question) {
        if (!isConfigured()) {
            throw new IllegalStateException("Cheia OPENAI_API_KEY nu este configurata pe server.");
        }
        if (question == null || question.isBlank()) {
            throw new IllegalArgumentException("Intrebarea nu poate fi goala.");
        }
        String sys = "Esti analistul AI pentru administratia publica din Cluj-Napoca. Foloseste uneltele disponibile pentru a interoga datele reale din sistem (sesizari, voturi, statusuri, departamente) si raspunde clar, structurat si concret in limba romana. Nu modifica sesizarile decat daca administratorul cere explicit acest lucru.";
        return runOpenAiWithMcpTools(sys, question.trim());
    }

    private String runOpenAiWithMcpTools(String systemPrompt, String userPrompt) {
        try {
            Map<String, ToolTarget> toolRegistry = new HashMap<>();
            ArrayNode toolsSchema = discoverMcpTools(toolRegistry);

            ArrayNode messages = objectMapper.createArrayNode();
            ObjectNode sysMsg = messages.addObject();
            sysMsg.put("role", "system");
            sysMsg.put("content", systemPrompt);

            ObjectNode usrMsg = messages.addObject();
            usrMsg.put("role", "user");
            usrMsg.put("content", userPrompt);

            for (int step = 0; step < 8; step++) {
                ObjectNode payload = objectMapper.createObjectNode();
                payload.put("model", "gpt-4o-mini");
                payload.put("temperature", 0.1);
                payload.set("messages", messages);
                if (!toolsSchema.isEmpty()) {
                    payload.set("tools", toolsSchema);
                }

                HttpRequest request = HttpRequest.newBuilder()
                        .uri(URI.create("https://api.openai.com/v1/chat/completions"))
                        .header("Authorization", "Bearer " + openAiApiKey.trim())
                        .header("Content-Type", "application/json")
                        .timeout(Duration.ofSeconds(45))
                        .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)))
                        .build();

                HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
                if (response.statusCode() >= 400) {
                    throw new RuntimeException("OpenAI API HTTP " + response.statusCode() + ": " + response.body());
                }

                JsonNode root = objectMapper.readTree(response.body());
                JsonNode assistantMessage = root.path("choices").path(0).path("message");
                messages.add(assistantMessage);

                JsonNode toolCalls = assistantMessage.path("tool_calls");
                if (!toolCalls.isArray() || toolCalls.isEmpty()) {
                    return assistantMessage.path("content").asText("Raport generat.");
                }

                for (JsonNode toolCall : toolCalls) {
                    String callId = toolCall.path("id").asText();
                    String fnName = toolCall.path("function").path("name").asText();
                    String argsJson = toolCall.path("function").path("arguments").asText("{}");

                    String toolResult = invokeTool(toolRegistry.get(fnName), argsJson);

                    ObjectNode toolMsg = messages.addObject();
                    toolMsg.put("role", "tool");
                    toolMsg.put("tool_call_id", callId);
                    toolMsg.put("content", toolResult);
                }
            }

            return "Procesarea AI s-a incheiat.";
        } catch (Exception e) {
            throw new RuntimeException("Eroare la comunicarea cu OpenAI: " + e.getMessage(), e);
        }
    }

    private ArrayNode discoverMcpTools(Map<String, ToolTarget> registry) {
        ArrayNode toolsArray = objectMapper.createArrayNode();
        for (String beanName : applicationContext.getBeanDefinitionNames()) {
            Object bean;
            try {
                bean = applicationContext.getBean(beanName);
            } catch (Exception ignored) {
                continue;
            }
            Class<?> targetClass = AopUtils.getTargetClass(bean);
            if (!targetClass.getName().startsWith("citymanagement.com.demo")) {
                continue;
            }
            for (Method method : targetClass.getDeclaredMethods()) {
                Tool toolAnn = method.getAnnotation(Tool.class);
                if (toolAnn == null) {
                    continue;
                }
                String toolName = toolAnn.name().isBlank() ? method.getName() : toolAnn.name();
                String description = toolAnn.description().isBlank() ? toolName : toolAnn.description();

                method.setAccessible(true);
                registry.put(toolName, new ToolTarget(bean, method));

                ObjectNode toolObj = toolsArray.addObject();
                toolObj.put("type", "function");
                ObjectNode fnObj = toolObj.putObject("function");
                fnObj.put("name", toolName);
                fnObj.put("description", description);

                ObjectNode paramsObj = fnObj.putObject("parameters");
                paramsObj.put("type", "object");
                ObjectNode propsObj = paramsObj.putObject("properties");
                ArrayNode reqArr = paramsObj.putArray("required");

                for (Parameter param : method.getParameters()) {
                    ToolParam tp = param.getAnnotation(ToolParam.class);
                    String paramName = param.getName();
                    ObjectNode prop = propsObj.putObject(paramName);
                    prop.put("type", mapJsonType(param.getType()));
                    if (tp != null && !tp.description().isBlank()) {
                        prop.put("description", tp.description());
                    }
                    if (tp == null || tp.required()) {
                        reqArr.add(paramName);
                    }
                }
            }
        }
        return toolsArray;
    }

private String invokeTool(ToolTarget target, String argsJson) {
        if (target == null) {
            System.err.println("Eroare @Tool: Unealta nu a fost gasita.");
            return "{\"error\": \"Unealta nu a fost gasita.\"}";
        }
        try {
            JsonNode argsNode = objectMapper.readTree(argsJson == null || argsJson.isBlank() ? "{}" : argsJson);
            Parameter[] params = target.method().getParameters();
            Object[] invokeArgs = new Object[params.length];

            for (int i = 0; i < params.length; i++) {
                JsonNode valNode = argsNode.get(params[i].getName());
                invokeArgs[i] = convertValue(valNode, params[i].getType());
            }

            Object result = target.method().invoke(target.bean(), invokeArgs);
            if (result == null) {
                return "OK";
            }
            if (result instanceof String str) {
                return str;
            }
            return objectMapper.writeValueAsString(result);
        } catch (Exception e) {
            Throwable cause = e.getCause() != null ? e.getCause() : e;
            System.err.println("Eroare executie @Tool [" + target.method().getName() + "] cu argumentele " + argsJson + ": " + cause.getMessage());
            cause.printStackTrace();
            return "{\"error\": \"" + cause.getMessage() + "\"}";
        }
    }

    private String mapJsonType(Class<?> type) {
        if (type == Long.class || type == long.class || type == Integer.class || type == int.class) {
            return "integer";
        }
        if (type == Double.class || type == double.class || type == Float.class || type == float.class) {
            return "number";
        }
        if (type == Boolean.class || type == boolean.class) {
            return "boolean";
        }
        return "string";
    }

    @SuppressWarnings({"unchecked", "rawtypes"})
    private Object convertValue(JsonNode node, Class<?> targetType) {
        if (node == null || node.isNull()) {
            if (targetType == long.class) return 0L;
            if (targetType == int.class) return 0;
            if (targetType == double.class) return 0.0;
            if (targetType == boolean.class) return false;
            return null;
        }
        if (targetType == Long.class || targetType == long.class) {
            return node.asLong();
        }
        if (targetType == Integer.class || targetType == int.class) {
            return node.asInt();
        }
        if (targetType == Double.class || targetType == double.class) {
            return node.asDouble();
        }
        if (targetType == Boolean.class || targetType == boolean.class) {
            return node.asBoolean();
        }
        if (targetType.isEnum()) {
            return Enum.valueOf((Class<Enum>) targetType, node.asText().trim().toUpperCase());
        }
        return node.isTextual() ? node.asText() : node.toString();
    }
}