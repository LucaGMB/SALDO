package com.saldo.contact.controller;

import com.saldo.contact.dto.ContactDto;
import com.saldo.contact.dto.CreateContactRequest;
import com.saldo.contact.dto.UpdateContactRequest;
import com.saldo.contact.service.ContactService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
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
    public ResponseEntity<List<ContactDto>> list() {
        return ResponseEntity.ok(contactService.listOwn());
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
}
