package com.saldo.auth.filter;

import com.saldo.auth.service.JwtService;
import com.saldo.user.repository.UserRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;
import java.util.UUID;

@Slf4j
@Component
@RequiredArgsConstructor
public class JwtAuthFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final UserRepository userRepository;

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        String uri = request.getRequestURI();
        String header = request.getHeader("Authorization");

        if (header == null || !header.startsWith("Bearer ")) {
            log.info("JwtAuthFilter: no Bearer token for {} (header={})", uri, header != null ? "present" : "null");
            chain.doFilter(request, response);
            return;
        }

        String token = header.substring(7);
        log.info("JwtAuthFilter: validating token for {} (len={})", uri, token.length());

        if (!jwtService.isValid(token)) {
            chain.doFilter(request, response);
            return;
        }

        try {
            String userId = jwtService.extractUserId(token);
            var existingAuth = SecurityContextHolder.getContext().getAuthentication();
            log.info("JwtAuthFilter: extracted userId='{}', existingAuth={} for {}", userId,
                    existingAuth != null ? existingAuth.getClass().getSimpleName() + "(" + existingAuth.getName() + ")" : "null", uri);

            if (userId != null && existingAuth == null) {
                var userOpt = userRepository.findById(UUID.fromString(userId));
                if (userOpt.isPresent()) {
                    var user = userOpt.get();
                    log.info("JwtAuthFilter: authenticated user {} ({})", user.getId(), user.getEmail());
                    UsernamePasswordAuthenticationToken auth =
                            new UsernamePasswordAuthenticationToken(user, null, List.of());
                    auth.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(auth);
                } else {
                    log.warn("JwtAuthFilter: user {} NOT FOUND in database for {}", userId, uri);
                }
            }
        } catch (Exception e) {
            log.error("JwtAuthFilter: EXCEPTION for {}: {}: {}", uri, e.getClass().getSimpleName(), e.getMessage(), e);
        }

        log.info("JwtAuthFilter: continuing chain for {}", uri);
        chain.doFilter(request, response);
    }
}
