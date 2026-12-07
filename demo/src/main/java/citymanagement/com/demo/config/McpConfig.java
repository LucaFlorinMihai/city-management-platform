package citymanagement.com.demo.config;

import citymanagement.com.demo.mcp.IncidentMcpTools;
import org.springframework.ai.tool.ToolCallbackProvider;
import org.springframework.ai.tool.method.MethodToolCallbackProvider;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class McpConfig {

    @Bean
    public ToolCallbackProvider incidentToolCallbackProvider(IncidentMcpTools incidentMcpTools) {
        return MethodToolCallbackProvider.builder()
                .toolObjects(incidentMcpTools)
                .build();
    }
}