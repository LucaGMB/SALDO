package com.saldo.auth;

import com.saldo.auth.model.RefreshToken;
import com.saldo.auth.repository.RefreshTokenRepository;
import com.saldo.auth.service.AuthService;
import com.saldo.auth.service.JwtService;
import com.saldo.common.exception.UnauthorizedException;
import com.saldo.user.model.User;
import com.saldo.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Captor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Map;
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

    @InjectMocks
    private AuthService authService;

    @Captor
    private ArgumentCaptor<RefreshToken> refreshTokenCaptor;

    private User user;
    private OAuth2User oauth2User;

    @BeforeEach
    void setUp() {
        user = User.builder()
                .id(UUID.randomUUID())
                .email("test@example.com")
                .displayName("Test User")
                .googleId("google-123")
                .build();

        oauth2User = new DefaultOAuth2User(
                java.util.List.of(() -> "ROLE_USER"),
                Map.of("sub", "google-123", "email", "test@example.com", "name", "Test User", "picture", "https://pic.com"),
                "email"
        );

        ReflectionTestUtils.setField(authService, "refreshTokenExpirationDays", 30);
    }

    @Test
    void upsertFromOAuth2_createsNewUser() {
        when(userRepository.findByGoogleId("google-123")).thenReturn(Optional.empty());
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(UUID.randomUUID());
            return u;
        });

        User result = authService.upsertFromOAuth2(oauth2User);

        assertThat(result.getEmail()).isEqualTo("test@example.com");
        assertThat(result.getDisplayName()).isEqualTo("Test User");
        verify(userRepository).save(any(User.class));
    }

    @Test
    void upsertFromOAuth2_updatesExistingUser() {
        when(userRepository.findByGoogleId("google-123")).thenReturn(Optional.of(user));
        when(userRepository.save(any(User.class))).thenReturn(user);

        User result = authService.upsertFromOAuth2(oauth2User);

        assertThat(result.getDisplayName()).isEqualTo("Test User");
        assertThat(result.getAvatarUrl()).isEqualTo("https://pic.com");
        verify(userRepository).save(user);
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
