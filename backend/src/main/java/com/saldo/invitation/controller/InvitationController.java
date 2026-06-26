package com.saldo.invitation.controller;

import com.saldo.invitation.dto.CreateInvitationRequest;
import com.saldo.invitation.dto.InvitationDto;
import com.saldo.invitation.service.InvitationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/invitations")
@RequiredArgsConstructor
public class InvitationController {

    private final InvitationService invitationService;

    @GetMapping("/sent")
    public ResponseEntity<List<InvitationDto>> listSent() {
        return ResponseEntity.ok(invitationService.listSent());
    }

    @GetMapping("/received")
    public ResponseEntity<List<InvitationDto>> listReceived() {
        return ResponseEntity.ok(invitationService.listReceived());
    }

    @PostMapping
    public ResponseEntity<InvitationDto> create(@Valid @RequestBody CreateInvitationRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(invitationService.create(request));
    }

    @GetMapping("/{token}")
    public ResponseEntity<InvitationDto> getByToken(@PathVariable String token) {
        return ResponseEntity.ok(invitationService.getByToken(token));
    }

    @PostMapping("/{token}/accept")
    public ResponseEntity<InvitationDto> accept(@PathVariable String token) {
        return ResponseEntity.ok(invitationService.accept(token));
    }

    @PostMapping("/{token}/decline")
    public ResponseEntity<InvitationDto> decline(@PathVariable String token) {
        return ResponseEntity.ok(invitationService.decline(token));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> cancel(@PathVariable UUID id) {
        invitationService.cancel(id);
        return ResponseEntity.noContent().build();
    }
}
