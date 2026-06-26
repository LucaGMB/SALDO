package com.saldo.invitation.controller;

import com.saldo.common.dto.PageResponse;
import com.saldo.invitation.dto.CreateInvitationRequest;
import com.saldo.invitation.dto.InvitationDto;
import com.saldo.invitation.service.InvitationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/invitations")
@RequiredArgsConstructor
public class InvitationController {

    private final InvitationService invitationService;

    @GetMapping("/sent")
    public ResponseEntity<PageResponse<InvitationDto>> listSent(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
        return ResponseEntity.ok(invitationService.listSentPaged(pageable));
    }

    @GetMapping("/received")
    public ResponseEntity<PageResponse<InvitationDto>> listReceived(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
        return ResponseEntity.ok(invitationService.listReceivedPaged(pageable));
    }

    @PostMapping
    public ResponseEntity<InvitationDto> create(@Valid @RequestBody CreateInvitationRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(invitationService.create(request));
    }

    @GetMapping("/preview/{token}")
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
