package com.urbansecurity.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI urbanSecurityOpenAPI() {
        return new OpenAPI().info(new Info()
                .title("Urban Security & Emergency Dispatch API")
                .version("1.0.0")
                .description("REST API quản lý an ninh đô thị và điều phối ứng cứu khẩn cấp đa lực lượng (PCCC, Y tế 115, CSGT)"));
    }
}
