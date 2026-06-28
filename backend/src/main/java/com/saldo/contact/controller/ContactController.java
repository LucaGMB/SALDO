package com.saldo.contact.controller;

import com.saldo.common.dto.PageResponse;
import com.saldo.contact.dto.ContactDto;
import com.saldo.contact.dto.CreateContactRequest;
import com.saldo.contact.dto.InviteContactResult;
import com.saldo.contact.dto.UpdateContactRequest;
import com.saldo.debt.dto.ContactBalanceDto;
import com.saldo.debt.dto.ContactDebtItemDto;
import com.saldo.contact.service.ContactService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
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

@Tag(name = "Contacts", description = "Endpoints for managing contacts and their invitations")
@RestController
@RequestMapping("/api/v1/contacts")
@RequiredArgsConstructor
public class ContactController {

    private final ContactService contactService;

    @Operation(summary = "List contacts",
            description = "Returns a paginated list of contacts for the current user.")
    @ApiResponse(responseCode = "200", description = "Paginated list of contacts")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @GetMapping
    public ResponseEntity<PageResponse<ContactDto>> list(
            @RequestParam(defaultValue = "0") @Parameter(description = "Page number (0-indexed)") int page,
            @RequestParam(defaultValue = "50") @Parameter(description = "Page size") int size,
            @RequestParam(defaultValue = "firstName") @Parameter(description = "Sort field") String sortBy,
            @RequestParam(defaultValue = "asc") @Parameter(description = "Sort direction: asc or desc") String sortDir) {
        Sort sort = sortDir.equalsIgnoreCase("desc") ? Sort.by(sortBy).descending() : Sort.by(sortBy).ascending();
        Pageable pageable = PageRequest.of(page, size, sort);
        return ResponseEntity.ok(contactService.listOwnPaged(pageable));
    }

    @Operation(summary = "Get contact by ID",
            description = "Returns a single contact.")
    @ApiResponse(responseCode = "200", description = "Contact found")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @ApiResponse(responseCode = "404", description = "Contact not found")
    @GetMapping("/{id}")
    public ResponseEntity<ContactDto> get(@PathVariable @Parameter(description = "Contact ID") UUID id) {
        return ResponseEntity.ok(contactService.getOwn(id));
    }

    @Operation(summary = "Create contact",
            description = "Creates a new contact for the current user.")
    @ApiResponse(responseCode = "201", description = "Contact created")
    @ApiResponse(responseCode = "400", description = "Validation error")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @PostMapping
    public ResponseEntity<ContactDto> create(@Valid @RequestBody CreateContactRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(contactService.create(request));
    }

    @Operation(summary = "Update contact",
            description = "Updates an existing contact.")
    @ApiResponse(responseCode = "200", description = "Contact updated")
    @ApiResponse(responseCode = "400", description = "Validation error")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @ApiResponse(responseCode = "404", description = "Contact not found")
    @PatchMapping("/{id}")
    public ResponseEntity<ContactDto> update(@PathVariable @Parameter(description = "Contact ID") UUID id,
                                             @Valid @RequestBody UpdateContactRequest request) {
        return ResponseEntity.ok(contactService.update(id, request));
    }

    @Operation(summary = "Delete contact",
            description = "Deletes a contact. Only succeeds if no active debts reference this contact.")
    @ApiResponse(responseCode = "204", description = "Contact deleted")
    @ApiResponse(responseCode = "400", description = "Contact has active debts")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @ApiResponse(responseCode = "404", description = "Contact not found")
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable @Parameter(description = "Contact ID") UUID id) {
        contactService.delete(id);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Invite contact to platform",
            description = "Sends an invitation to the contact to join the platform, or returns an existing link.")
    @ApiResponse(responseCode = "200", description = "Invitation result (sent, already linked, or pending)")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @ApiResponse(responseCode = "404", description = "Contact not found")
    @PostMapping("/{id}/invite")
    public ResponseEntity<InviteContactResult> inviteContact(@PathVariable @Parameter(description = "Contact ID") UUID id) {
        return ResponseEntity.ok(contactService.inviteContact(id));
    }

    @Operation(summary = "Get debts for contact",
            description = "Returns all debts associated with a specific contact.")
    @ApiResponse(responseCode = "200", description = "List of debts for the contact")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @ApiResponse(responseCode = "404", description = "Contact not found")
    @GetMapping("/{id}/debts")
    public ResponseEntity<List<ContactDebtItemDto>> getDebts(@PathVariable @Parameter(description = "Contact ID") UUID id) {
        return ResponseEntity.ok(contactService.getDebtsForContact(id));
    }

    @Operation(summary = "Get contact balances",
            description = "Returns aggregated balances (owed to me / I owe) grouped by contact.")
    @ApiResponse(responseCode = "200", description = "List of contact balances")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @GetMapping("/balances")
    public ResponseEntity<List<ContactBalanceDto>> balances() {
        return ResponseEntity.ok(contactService.getContactBalances());
    }
}
