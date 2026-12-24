package com.saldo.auth;

import com.saldo.auth.dto.LoginRequest;
import com.saldo.auth.dto.RegisterRequest;
import com.saldo.auth.model.RefreshToken;
import com.saldo.auth.repository.RefreshTokenRepository;
import com.saldo.auth.service.AuthService;
import com.saldo.auth.service.JwtService;
import com.saldo.common.exception.BadRequestException;
import com.saldo.common.exception.UnauthorizedException;
import com.saldo.user.dto.UserDto;
import com.saldo.user.model.User;
import com.saldo.user.repository.UserRepository;
import com.saldo.user.service.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Captor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock private UserRepository userRepository;
    @Mock private RefreshTokenRepository refreshTokenRepository;
    @Mock private JwtService jwtService;
    @Mock private UserService userService;
    @Mock private PasswordEncoder passwordEncoder;

    @InjectMocks
    private AuthService authService;

    @Captor
    private ArgumentCaptor<RefreshToken> refreshTokenCaptor;

    private User user;

    @BeforeEach
    void setUp() {
        user = User.builder()
                .id(UUID.randomUUID())
                .email("test@example.com")
                .password("$2a$10$hashedpassword")
                .displayName("Test User")
                .preferredCurrency("ARS")
                .numberFormat("es-AR")
                .build();

        ReflectionTestUtils.setField(authService, "refreshTokenExpirationDays", 30);
    }

    @Test
    void hasUsers_returnsTrueWhenCountGreaterThanZero() {
        when(userRepository.count()).thenReturn(1L);
        assertThat(authService.hasUsers()).isTrue();
    }

    @Test
    void hasUsers_returnsFalseWhenEmpty() {
        when(userRepository.count()).thenReturn(0L);
        assertThat(authService.hasUsers()).isFalse();
    }

    @Test
    void login_withValidCredentials_returnsAuthResult() {
        when(userRepository.findByEmail("test@example.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("secret123", user.getPassword())).thenReturn(true);
        when(jwtService.generate(user)).thenReturn("jwt-token");
        when(userService.toDto(user)).thenReturn(new UserDto(user.getId(), user.getEmail(), user.getDisplayName(), null, "ARS", "es-AR", false, OffsetDateTime.now()));
        when(refreshTokenRepository.save(any(RefreshToken.class))).thenAnswer(inv -> inv.getArgument(0));

        AuthService.AuthResult result = authService.login(new LoginRequest("test@example.com", "secret123"));

        assertThat(result).isNotNull();
        assertThat(result.authResponse().accessToken()).isEqualTo("jwt-token");
        assertThat(result.authResponse().user()).isNotNull();
        assertThat(result.refreshToken()).hasSize(64);
    }

    @Test
    void login_withInvalidPassword_throwsUnauthorized() {
        when(userRepository.findByEmail("test@example.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("wrongpass", user.getPassword())).thenReturn(false);

        assertThatThrownBy(() -> authService.login(new LoginRequest("test@example.com", "wrongpass")))
                .isInstanceOf(UnauthorizedException.class);
    }

    @Test
    void login_withNonExistentEmail_throwsUnauthorized() {
        when(userRepository.findByEmail("nobody@example.com")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> authService.login(new LoginRequest("nobody@example.com", "secret123")))
                .isInstanceOf(UnauthorizedException.class);
    }

    @Test
    void register_withNewEmail_createsUser() {
        RegisterRequest req = new RegisterRequest("new@example.com", "password123", "New User", "USD");
        when(userRepository.existsByEmail("new@example.com")).thenReturn(false);
        when(passwordEncoder.encode("password123")).thenReturn("encoded-pass");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(UUID.randomUUID());
            return u;
        });
        when(jwtService.generate(any(User.class))).thenReturn("new-jwt-token");
        when(userService.toDto(any(User.class))).thenReturn(new UserDto(UUID.randomUUID(), "new@example.com", "New User", null, "USD", "es-AR", false, OffsetDateTime.now()));
        when(refreshTokenRepository.save(any(RefreshToken.class))).thenAnswer(inv -> inv.getArgument(0));

        AuthService.AuthResult result = authService.register(req);

        assertThat(result).isNotNull();
        assertThat(result.authResponse().accessToken()).isEqualTo("new-jwt-token");
        verify(userRepository).save(any(User.class));
    }

    @Test
    void register_isClosedOnceTheOwnerExists() {
        when(userRepository.count()).thenReturn(1L);

        assertThatThrownBy(() -> authService.register(new RegisterRequest("other@example.com", "password123", "Other", "ARS")))
                .hasMessageContaining("cerrado");
        verify(userRepository, never()).save(any());

        ReflectionTestUtils.setField(authService, "allowRegistration", true);
        assertThat(authService.isRegistrationOpen()).isTrue();
    }

    @Test
    void register_withExistingEmail_throwsBadRequest() {
        RegisterRequest req = new RegisterRequest("test@example.com", "password123", "User", "ARS");
        when(userRepository.existsByEmail("test@example.com")).thenReturn(true);

        assertThatThrownBy(() -> authService.register(req))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void createRefreshToken_savesHashedToken() {
        when(refreshTokenRepository.save(any(RefreshToken.class))).thenAnswer(inv -> inv.getArgument(0));

        String plaintext = authService.createRefreshToken(user);

        assertThat(plaintext).isNotNull();
        assertThat(plaintext).hasSize(64);

        verify(refreshTokenRepository).save(refreshTokenCaptor.capture());
        RefreshToken saved = refreshTokenCaptor.getValue();
        assertThat(saved.getUser()).isEqualTo(user);
        assertThat(saved.isRevoked()).isFalse();
        assertThat(saved.getTokenHash()).isNotEqualTo(plaintext);
        assertThat(saved.getExpiresAt()).isAfter(OffsetDateTime.now(ZoneOffset.UTC));
    }

    @Test
    void rotateRefreshToken_rotatesSuccessfully() {
        String plaintext = "abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890";
        String hash = sha256Hex(plaintext);
        OffsetDateTime future = OffsetDateTime.now(ZoneOffset.UTC).plusDays(10);

        RefreshToken stored = RefreshToken.builder()
                .id(UUID.randomUUID())
                .user(user)
                .tokenHash(hash)
                .expiresAt(future)
                .revoked(false)
                .build();

        when(refreshTokenRepository.findByTokenHashAndRevokedFalse(hash))
                .thenReturn(Optional.of(stored));
        when(refreshTokenRepository.save(any(RefreshToken.class))).thenAnswer(inv -> inv.getArgument(0));

        String newToken = authService.rotateRefreshToken(plaintext);

        assertThat(newToken).isNotNull();
        assertThat(newToken).isNotEqualTo(plaintext);
        assertThat(stored.isRevoked()).isTrue();
        verify(refreshTokenRepository, times(2)).save(any(RefreshToken.class));
    }

    @Test
    void rotateRefreshToken_throwsWhenTokenNotFound() {
        String plaintext = "abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890";
        String hash = sha256Hex(plaintext);

        when(refreshTokenRepository.findByTokenHashAndRevokedFalse(hash))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> authService.rotateRefreshToken(plaintext))
                .isInstanceOf(UnauthorizedException.class);
    }

    @Test
    void rotateRefreshToken_throwsWhenExpired() {
        String plaintext = "abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890";
        String hash = sha256Hex(plaintext);

        RefreshToken expired = RefreshToken.builder()
                .id(UUID.randomUUID())
                .user(user)
                .tokenHash(hash)
                .expiresAt(OffsetDateTime.now(ZoneOffset.UTC).minusDays(1))
                .revoked(false)
                .build();

        when(refreshTokenRepository.findByTokenHashAndRevokedFalse(hash))
                .thenReturn(Optional.of(expired));

        assertThatThrownBy(() -> authService.rotateRefreshToken(plaintext))
                .isInstanceOf(UnauthorizedException.class);

        assertThat(expired.isRevoked()).isTrue();
    }

    @Test
    void generateAccessToken_returnsJwt() {
        String plaintext = "abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890";
        String hash = sha256Hex(plaintext);

        RefreshToken stored = RefreshToken.builder()
                .id(UUID.randomUUID())
                .user(user)
                .tokenHash(hash)
                .expiresAt(OffsetDateTime.now(ZoneOffset.UTC).plusDays(10))
                .revoked(false)
                .build();

        when(refreshTokenRepository.findByTokenHashAndRevokedFalse(hash))
                .thenReturn(Optional.of(stored));
        when(jwtService.generate(user)).thenReturn("jwt-token");

        String accessToken = authService.generateAccessToken(plaintext);

        assertThat(accessToken).isEqualTo("jwt-token");
    }

    @Test
    void generateAccessToken_throwsWhenExpired() {
        String plaintext = "abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890";
        String hash = sha256Hex(plaintext);

        RefreshToken expired = RefreshToken.builder()
                .id(UUID.randomUUID())
                .user(user)
                .tokenHash(hash)
                .expiresAt(OffsetDateTime.now(ZoneOffset.UTC).minusDays(1))
                .revoked(false)
                .build();

        when(refreshTokenRepository.findByTokenHashAndRevokedFalse(hash))
                .thenReturn(Optional.of(expired));

        assertThatThrownBy(() -> authService.generateAccessToken(plaintext))
                .isInstanceOf(UnauthorizedException.class);
    }

    @Test
    void revokeRefreshToken_revokesToken() {
        String plaintext = "abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890";
        String hash = sha256Hex(plaintext);

        RefreshToken stored = RefreshToken.builder()
                .id(UUID.randomUUID())
                .user(user)
                .tokenHash(hash)
                .expiresAt(OffsetDateTime.now(ZoneOffset.UTC).plusDays(10))
                .revoked(false)
                .build();

        when(refreshTokenRepository.findByTokenHashAndRevokedFalse(hash))
                .thenReturn(Optional.of(stored));

        authService.revokeRefreshToken(plaintext);

        assertThat(stored.isRevoked()).isTrue();
    }

    @Test
    void revokeRefreshToken_doesNothingWhenNotFound() {
        String plaintext = "abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890";
        String hash = sha256Hex(plaintext);

        when(refreshTokenRepository.findByTokenHashAndRevokedFalse(hash))
                .thenReturn(Optional.empty());

        authService.revokeRefreshToken(plaintext);

        verify(refreshTokenRepository, never()).save(any());
    }

    private String sha256Hex(String input) {
        try {
            var digest = java.security.MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(input.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            return java.util.HexFormat.of().formatHex(hash);
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new RuntimeException(e);
        }
    }
}
