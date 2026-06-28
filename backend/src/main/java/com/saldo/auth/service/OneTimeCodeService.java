package com.saldo.auth.service;

import com.saldo.common.exception.BadRequestException;
import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.util.HexFormat;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

@Service
@Slf4j
public class OneTimeCodeService {

    private static final int CODE_BYTES = 16;
    private static final long CODE_TTL_MS = 60_000;

    private final ConcurrentMap<String, String> codes = new ConcurrentHashMap<>();
    private final SecureRandom secureRandom = new SecureRandom();

    @PostConstruct
    void startCleanup() {
        Executors.newSingleThreadScheduledExecutor(r -> {
            Thread t = new Thread(r, "one-time-code-cleanup");
            t.setDaemon(true);
            return t;
        }).scheduleAtFixedRate(codes::clear, 1, 1, TimeUnit.MINUTES);
    }

    public String store(String accessToken) {
        String code = generateCode();
        codes.put(code, accessToken);
        return code;
    }

    public String redeem(String code) {
        String token = codes.remove(code);
        if (token == null) {
            throw new BadRequestException("Código inválido o expirado");
        }
        return token;
    }

    private String generateCode() {
        byte[] bytes = new byte[CODE_BYTES];
        secureRandom.nextBytes(bytes);
        return HexFormat.of().formatHex(bytes);
    }
}
