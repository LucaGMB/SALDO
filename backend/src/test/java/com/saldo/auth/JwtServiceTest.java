package com.saldo.auth;

import com.saldo.auth.service.JwtService;
import com.saldo.user.model.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;

@ExtendWith(MockitoExtension.class)
class JwtServiceTest {

    private JwtService jwtService;

    private User user;

    private static final String TEST_SECRET = "dGVzdC1zZWNyZXQtdGhhdC1pcy1sb25nLWVub3VnaC1mb3ItdGVzdGluZy1wdXJwb3Nlcw==";

    @BeforeEach
    void setUp() {
        jwtService = new JwtService();
        ReflectionTestUtils.setField(jwtService, "secret", TEST_SECRET);
        ReflectionTestUtils.setField(jwtService, "expirationMs", 900000L);

        user = User.builder()
                .id(UUID.randomUUID())
                .email("test@example.com")
                .displayName("Test User")
                .build();
    }

    @Test
    void generate_createsValidJwt() {
        String token = jwtService.generate(user);

        assertThat(token).isNotNull();
        assertThat(token).isNotEmpty();
    }

    @Test
    void isValid_returnsTrueForValidToken() {
        String token = jwtService.generate(user);

        assertThat(jwtService.isValid(token)).isTrue();
    }

    @Test
    void isValid_returnsFalseForInvalidToken() {
        assertThat(jwtService.isValid("invalid-token")).isFalse();
    }

    @Test
    void extractUserId_returnsSubject() {
        String token = jwtService.generate(user);

        String userId = jwtService.extractUserId(token);

        assertThat(userId).isEqualTo(user.getId().toString());
    }

    @Test
    void generateAndValidate_roundTrip() {
        String token = jwtService.generate(user);

        assertThat(jwtService.isValid(token)).isTrue();
        assertThat(jwtService.extractUserId(token)).isEqualTo(user.getId().toString());
    }

    @Test
    void isValid_returnsFalseForExpiredToken() {
        ReflectionTestUtils.setField(jwtService, "expirationMs", -1000L);
        String token = jwtService.generate(user);

        assertThat(jwtService.isValid(token)).isFalse();
    }

    @Test
    void refusesToStartWithoutAPrivateSecret() {
        assertDoesNotThrow(() -> ReflectionTestUtils.invokeMethod(jwtService, "rejectUnsafeSecret"));
        for (String unsafe : new String[]{"", "dGVzdC1zZWNyZXQta2V5LWZvci1zYWxkby1wbGF0Zm9ybS1qd3QtMjU2Yml0cw==", "c2hvcnQ="}) {
            ReflectionTestUtils.setField(jwtService, "secret", unsafe);
            assertThatThrownBy(() -> ReflectionTestUtils.invokeMethod(jwtService, "rejectUnsafeSecret")).isInstanceOf(RuntimeException.class);
        }
    }
}
