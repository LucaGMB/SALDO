package com.saldo.user;

import com.saldo.common.SecurityUtils;
import com.saldo.user.dto.UpdateUserRequest;
import com.saldo.user.dto.UserDto;
import com.saldo.user.model.User;
import com.saldo.user.repository.UserRepository;
import com.saldo.user.service.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock private UserRepository userRepository;
    @Mock private SecurityUtils securityUtils;

    @InjectMocks
    private UserService userService;

    private User currentUser;

    @BeforeEach
    void setUp() {
        currentUser = User.builder()
                .id(UUID.randomUUID())
                .email("test@example.com")
                .displayName("Test User")
                .googleId("google-123")
                .preferredCurrency("USD")
                .numberFormat("en-US")
                .build();
    }

    @Test
    void getCurrentUserDto_returnsUserDto() {
        when(securityUtils.getCurrentUser()).thenReturn(currentUser);

        var result = userService.getCurrentUserDto();

        assertThat(result.email()).isEqualTo("test@example.com");
        assertThat(result.displayName()).isEqualTo("Test User");
        assertThat(result.preferredCurrency()).isEqualTo("USD");
    }

    @Test
    void updateCurrentUser_updatesDisplayName() {
        when(securityUtils.getCurrentUser()).thenReturn(currentUser);
        var req = new UpdateUserRequest("New Name", null, null, null);

        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        var result = userService.updateCurrentUser(req);

        assertThat(result.displayName()).isEqualTo("New Name");
        assertThat(result.preferredCurrency()).isEqualTo("USD");
    }

    @Test
    void updateCurrentUser_updatesPreferredCurrency() {
        when(securityUtils.getCurrentUser()).thenReturn(currentUser);
        var req = new UpdateUserRequest(null, "EUR", null, null);

        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        var result = userService.updateCurrentUser(req);

        assertThat(result.preferredCurrency()).isEqualTo("EUR");
    }

    @Test
    void updateCurrentUser_updatesNumberFormat() {
        when(securityUtils.getCurrentUser()).thenReturn(currentUser);
        var req = new UpdateUserRequest(null, null, "de-DE", null);

        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        var result = userService.updateCurrentUser(req);

        assertThat(result.numberFormat()).isEqualTo("de-DE");
    }

    @Test
    void findByEmail_returnsUser() {
        when(userRepository.findByEmail("test@example.com"))
                .thenReturn(Optional.of(currentUser));

        var result = userService.findByEmail("test@example.com");

        assertThat(result).isPresent();
        assertThat(result.get().email()).isEqualTo("test@example.com");
    }

    @Test
    void findByEmail_returnsEmptyWhenNotFound() {
        when(userRepository.findByEmail("nonexistent@example.com"))
                .thenReturn(Optional.empty());

        var result = userService.findByEmail("nonexistent@example.com");

        assertThat(result).isEmpty();
    }

    @Test
    void toDto_mapsAllFields() {
        var dto = userService.toDto(currentUser);

        assertThat(dto.id()).isEqualTo(currentUser.getId());
        assertThat(dto.email()).isEqualTo("test@example.com");
        assertThat(dto.displayName()).isEqualTo("Test User");
        assertThat(dto.preferredCurrency()).isEqualTo("USD");
        assertThat(dto.numberFormat()).isEqualTo("en-US");
    }
}
