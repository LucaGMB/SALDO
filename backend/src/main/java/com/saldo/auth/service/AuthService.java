package com.saldo.auth.service;

import com.saldo.auth.dto.AuthResponse;
import com.saldo.auth.dto.LoginRequest;
import com.saldo.auth.dto.RegisterRequest;
import com.saldo.auth.model.RefreshToken;
import com.saldo.auth.repository.RefreshTokenRepository;
import com.saldo.common.exception.ApiException;
import com.saldo.common.exception.BadRequestException;
import com.saldo.common.exception.UnauthorizedException;
import com.saldo.user.model.User;
import com.saldo.user.repository.UserRepository;
import com.saldo.user.service.UserService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.HexFormat;

@Service
@RequiredArgsConstructor
@Slf4j
public class AuthService {

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final JwtService jwtService;
    private final UserService userService;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.refresh-token.expiration-days}")
    private int refreshTokenExpirationDays;

    @Value("${app.allow-registration:false}")
    private boolean allowRegistration;

    public record AuthResult(AuthResponse authResponse, String refreshToken) {}

    @Transactional(readOnly = true)
    public boolean hasUsers() {
        return userRepository.count() > 0;
    }

    @Transactional
    public AuthResult login(LoginRequest req) {
        String email = req.email().trim().toLowerCase();
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new UnauthorizedException("Credenciales inválidas"));

        if (user.getPassword() == null || !passwordEncoder.matches(req.password(), user.getPassword())) {
            throw new UnauthorizedException("Credenciales inválidas");
        }

        String accessToken = jwtService.generate(user);
        String refreshToken = createRefreshToken(user);

        return new AuthResult(new AuthResponse(accessToken, userService.toDto(user)), refreshToken);
    }

    /** The first account is always allowed: it is how the owner sets Saldo up. */
    @Transactional(readOnly = true)
    public boolean isRegistrationOpen() {
        return allowRegistration || !hasUsers();
    }

    @Transactional
    public AuthResult register(RegisterRequest req) {
        if (!isRegistrationOpen()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "El registro de cuentas nuevas está cerrado");
        }
        String email = req.email().trim().toLowerCase();
        if (userRepository.existsByEmail(email)) {
            throw new BadRequestException("El email ya está registrado");
        }

        String currency = (req.preferredCurrency() != null && !req.preferredCurrency().isBlank())
                ? req.preferredCurrency().trim().toUpperCase()
                : "ARS";

        User user = User.builder()
                .email(email)
                .password(passwordEncoder.encode(req.password()))
                .displayName(req.displayName().trim())
                .preferredCurrency(currency)
                .numberFormat("es-AR")
                .installmentsExpandedDefault(false)
                .build();

        User saved = userRepository.save(user);
        String accessToken = jwtService.generate(saved);
        String refreshToken = createRefreshToken(saved);

        return new AuthResult(new AuthResponse(accessToken, userService.toDto(saved)), refreshToken);
    }

    @Transactional
    public String createRefreshToken(User user) {
        String plaintext = generateSecureToken();
        String hash      = sha256(plaintext);

        refreshTokenRepository.save(
                RefreshToken.builder()
                        .user(user)
                        .tokenHash(hash)
                        .expiresAt(OffsetDateTime.now(ZoneOffset.UTC).plusDays(refreshTokenExpirationDays))
                        .revoked(false)
                        .build()
        );

        return plaintext;
    }

    @Transactional
    public String rotateRefreshToken(String incomingToken) {
        String hash = sha256(incomingToken);

        RefreshToken stored = refreshTokenRepository.findByTokenHashAndRevokedFalse(hash)
                .orElseThrow(() -> new UnauthorizedException("Invalid or expired refresh token"));

        if (stored.getExpiresAt().isBefore(OffsetDateTime.now(ZoneOffset.UTC))) {
            stored.setRevoked(true);
            refreshTokenRepository.save(stored);
            throw new UnauthorizedException("Refresh token expired");
        }

        stored.setRevoked(true);
        refreshTokenRepository.save(stored);

        return createRefreshToken(stored.getUser());
    }

    @Transactional
    public String generateAccessToken(String refreshToken) {
        String hash = sha256(refreshToken);

        RefreshToken stored = refreshTokenRepository.findByTokenHashAndRevokedFalse(hash)
                .orElseThrow(() -> new UnauthorizedException("Invalid refresh token"));

        if (stored.getExpiresAt().isBefore(OffsetDateTime.now(ZoneOffset.UTC))) {
            stored.setRevoked(true);
            refreshTokenRepository.save(stored);
            throw new UnauthorizedException("Refresh token expired");
        }

        return jwtService.generate(stored.getUser());
    }

    @Transactional
    public void revokeRefreshToken(String plaintext) {
        String hash = sha256(plaintext);
        refreshTokenRepository.findByTokenHashAndRevokedFalse(hash)
                .ifPresent(token -> {
                    token.setRevoked(true);
                    refreshTokenRepository.save(token);
                });
    }

    private String generateSecureToken() {
        byte[] bytes = new byte[32];
        new SecureRandom().nextBytes(bytes);
        return HexFormat.of().formatHex(bytes);
    }

    private String sha256(String input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new RuntimeException("SHA-256 not available", e);
        }
    }
}
