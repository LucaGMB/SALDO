package com.saldo.contact;

import com.saldo.audit.service.AuditService;
import com.saldo.common.SecurityUtils;
import com.saldo.common.exception.ResourceNotFoundException;
import com.saldo.contact.dto.ContactDto;
import com.saldo.contact.dto.CreateContactRequest;
import com.saldo.contact.model.Contact;
import com.saldo.contact.repository.ContactRepository;
import com.saldo.contact.service.ContactService;
import com.saldo.debt.repository.DebtRepository;
import com.saldo.invitation.repository.InvitationRepository;
import com.saldo.payment.repository.PaymentRepository;
import com.saldo.payment.service.BalanceCalculator;
import com.saldo.user.model.User;
import com.saldo.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ContactServiceTest {

    @Mock private ContactRepository contactRepository;
    @Mock private UserRepository userRepository;
    @Mock private DebtRepository debtRepository;
    @Mock private InvitationRepository invitationRepository;
    @Mock private PaymentRepository paymentRepository;
    @Mock private BalanceCalculator balanceCalculator;
    @Mock private AuditService auditService;
    @Mock private SecurityUtils securityUtils;

    @InjectMocks
    private ContactService contactService;

    private User currentUser;

    @BeforeEach
    void setUp() {
        currentUser = User.builder()
                .id(UUID.randomUUID())
                .email("test@example.com")
                .displayName("Test User")
                .googleId("google-123")
                .build();
        when(securityUtils.getCurrentUser()).thenReturn(currentUser);
    }

    @Test
    void create_savesContactWithOwner() {
        CreateContactRequest req = new CreateContactRequest(
                "Juan", "Perez", "Juancho", "juan@example.com", "+5411", "notas", null, null
        );

        Contact saved = Contact.builder()
                .id(UUID.randomUUID())
                .owner(currentUser)
                .firstName("Juan")
                .lastName("Perez")
                .build();

        when(contactRepository.save(any())).thenReturn(saved);
        doNothing().when(auditService).log(any(), any(), any(), any(), any(), any(), any());

        ContactDto result = contactService.create(req);

        assertThat(result.firstName()).isEqualTo("Juan");
        verify(contactRepository).save(any(Contact.class));
    }

    @Test
    void listOwn_returnsContactsForCurrentUser() {
        Contact c1 = Contact.builder().id(UUID.randomUUID()).owner(currentUser).firstName("Ana").build();
        Contact c2 = Contact.builder().id(UUID.randomUUID()).owner(currentUser).firstName("Bob").build();

        when(contactRepository.findByOwnerOrderByFirstNameAsc(currentUser)).thenReturn(List.of(c1, c2));

        List<ContactDto> result = contactService.listOwn();
        assertThat(result).hasSize(2);
    }

    @Test
    void getOwn_throwsWhenNotFound() {
        UUID id = UUID.randomUUID();
        when(contactRepository.findByIdAndOwner(id, currentUser)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> contactService.getOwn(id))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void delete_removesContact_whenNoActiveDebts() {
        UUID id = UUID.randomUUID();
        Contact contact = Contact.builder().id(id).owner(currentUser).firstName("Test").build();

        when(contactRepository.findByIdAndOwner(id, currentUser)).thenReturn(Optional.of(contact));
        when(debtRepository.findActiveForContact(contact)).thenReturn(Collections.emptyList());
        doNothing().when(auditService).log(any(), any(), any(), any(), any(), any(), any());

        contactService.delete(id);

        verify(debtRepository).clearCreditorContact(contact);
        verify(debtRepository).clearDebtorContact(contact);
        verify(contactRepository).delete(contact);
    }
}
