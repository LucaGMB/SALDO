package com.saldo.contact.controller;

import com.saldo.common.dto.PageResponse;
import com.saldo.contact.dto.ContactDto;
import com.saldo.contact.dto.CreateContactRequest;
import com.saldo.contact.dto.InviteContactResult;
import com.saldo.contact.dto.UpdateContactRequest;
import com.saldo.debt.dto.ContactBalanceDto;
import com.saldo.debt.dto.ContactDebtItemDto;
import com.saldo.contact.service.ContactService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/contacts")
@RequiredArgsConstructor
public class ContactController {

    private final ContactService contactService;

    @GetMapping
    public ResponseEntity<PageResponse<ContactDto>> list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size,
            @RequestParam(defaultValue = "firstName") String sortBy,
            @RequestParam(defaultValue = "asc") String sortDir) {
        Sort sort = sortDir.equalsIgnoreCase("desc") ? Sort.by(sortBy).descending() : Sort.by(sortBy).ascending();
        Pageable pageable = PageRequest.of(page, size, sort);
        return ResponseEntity.ok(contactService.listOwnPaged(pageable));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ContactDto> get(@PathVariable UUID id) {
        return ResponseEntity.ok(contactService.getOwn(id));
    }

    @PostMapping
    public ResponseEntity<ContactDto> create(@Valid @RequestBody CreateContactRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(contactService.create(request));
    }

    @PatchMapping("/{id}")
    public ResponseEntity<ContactDto> update(@PathVariable UUID id,
                                             @Valid @RequestBody UpdateContactRequest request) {
        return ResponseEntity.ok(contactService.update(id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        contactService.delete(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/invite")
    public ResponseEntity<InviteContactResult> inviteContact(@PathVariable UUID id) {
        return ResponseEntity.ok(contactService.inviteContact(id));
    }

    @GetMapping("/{id}/debts")
    public ResponseEntity<List<ContactDebtItemDto>> getDebts(@PathVariable UUID id) {
        return ResponseEntity.ok(contactService.getDebtsForContact(id));
    }

    @GetMapping("/balances")
    public ResponseEntity<List<ContactBalanceDto>> balances() {
        return ResponseEntity.ok(contactService.getContactBalances());
    }
}
