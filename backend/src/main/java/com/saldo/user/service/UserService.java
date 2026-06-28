package com.saldo.user.service;

import com.saldo.common.SecurityUtils;
import com.saldo.common.exception.ResourceNotFoundException;
import com.saldo.user.dto.UpdateUserRequest;
import com.saldo.user.dto.UserDto;
import com.saldo.user.model.User;
import com.saldo.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final SecurityUtils securityUtils;

    @Transactional(readOnly = true)
    public UserDto getCurrentUserDto() {
        return toDto(securityUtils.getCurrentUser());
    }

    @Transactional
    public UserDto updateCurrentUser(UpdateUserRequest request) {
        User user = securityUtils.getCurrentUser();

        if (request.displayName() != null) {
            user.setDisplayName(request.displayName());
        }
        if (request.preferredCurrency() != null) {
            user.setPreferredCurrency(request.preferredCurrency().toUpperCase());
        }
        if (request.numberFormat() != null) {
            user.setNumberFormat(request.numberFormat());
        }
        if (request.installmentsExpandedDefault() != null) {
            user.setInstallmentsExpandedDefault(request.installmentsExpandedDefault());
        }

        return toDto(userRepository.save(user));
    }

    @Transactional(readOnly = true)
    public Optional<UserDto> findByEmail(String email) {
        return userRepository.findByEmail(email).map(this::toDto);
    }

    public UserDto toDto(User user) {
        return new UserDto(
                user.getId(),
                user.getEmail(),
                user.getDisplayName(),
                user.getAvatarUrl(),
                user.getPreferredCurrency(),
                user.getNumberFormat(),
                user.isInstallmentsExpandedDefault(),
                user.getCreatedAt()
        );
    }
}
