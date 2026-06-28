package com.saldo.invitation.controller;

import com.saldo.common.dto.PageResponse;
import com.saldo.invitation.dto.CreateInvitationRequest;
import com.saldo.invitation.dto.InvitationDto;
import com.saldo.invitation.service.InvitationService;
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

import java.util.UUID;

@Tag(name = "Invitations", description = "Endpoints for managing invitations to share debts or contacts")
@RestController
@RequestMapping("/api/v1/invitations")
@RequiredArgsConstructor
public class InvitationController {

    private final InvitationService invitationService;

    @Operation(summary = "List sent invitations",
            description = "Returns a paginated list of invitations sent by the current user.")
    @ApiResponse(responseCode = "200", description = "Paginated list of sent invitations")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @GetMapping("/sent")
    public ResponseEntity<PageResponse<InvitationDto>> listSent(
            @RequestParam(defaultValue = "0") @Parameter(description = "Page number (0-indexed)") int page,
            @RequestParam(defaultValue = "20") @Parameter(description = "Page size") int size) {
        Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
        return ResponseEntity.ok(invitationService.listSentPaged(pageable));
    }

    @Operation(summary = "List received invitations",
            description = "Returns a paginated list of invitations received by the current user.")
    @ApiResponse(responseCode = "200", description = "Paginated list of received invitations")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @GetMapping("/received")
    public ResponseEntity<PageResponse<InvitationDto>> listReceived(
            @RequestParam(defaultValue = "0") @Parameter(description = "Page number (0-indexed)") int page,
            @RequestParam(defaultValue = "20") @Parameter(description = "Page size") int size) {
        Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
        return ResponseEntity.ok(invitationService.listReceivedPaged(pageable));
    }

    @Operation(summary = "Create invitation",
            description = "Sends an invitation for a debt to another user by email.")
    @ApiResponse(responseCode = "201", description = "Invitation created")
    @ApiResponse(responseCode = "400", description = "Validation error or duplicate invitation")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @PostMapping
    public ResponseEntity<InvitationDto> create(@Valid @RequestBody CreateInvitationRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(invitationService.create(request));
    }

    @Operation(summary = "Preview invitation by token",
            description = "Returns invitation details by token (public, no auth required).")
    @ApiResponse(responseCode = "200", description = "Invitation details")
    @ApiResponse(responseCode = "404", description = "Invitation not found or expired")
    @GetMapping("/preview/{token}")
    public ResponseEntity<InvitationDto> getByToken(@PathVariable @Parameter(description = "Invitation token") String token) {
        return ResponseEntity.ok(invitationService.getByToken(token));
    }

    @Operation(summary = "Accept invitation",
            description = "Accepts a pending invitation by token.")
    @ApiResponse(responseCode = "200", description = "Invitation accepted")
    @ApiResponse(responseCode = "400", description = "Invitation already responded or expired")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @ApiResponse(responseCode = "404", description = "Invitation not found")
    @PostMapping("/{token}/accept")
    public ResponseEntity<InvitationDto> accept(@PathVariable @Parameter(description = "Invitation token") String token) {
        return ResponseEntity.ok(invitationService.accept(token));
    }

    @Operation(summary = "Decline invitation",
            description = "Declines a pending invitation by token.")
    @ApiResponse(responseCode = "200", description = "Invitation declined")
    @ApiResponse(responseCode = "400", description = "Invitation already responded or expired")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @ApiResponse(responseCode = "404", description = "Invitation not found")
    @PostMapping("/{token}/decline")
    public ResponseEntity<InvitationDto> decline(@PathVariable @Parameter(description = "Invitation token") String token) {
        return ResponseEntity.ok(invitationService.decline(token));
    }

    @Operation(summary = "Cancel invitation",
            description = "Cancels a sent invitation by its ID.")
    @ApiResponse(responseCode = "204", description = "Invitation cancelled")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @ApiResponse(responseCode = "404", description = "Invitation not found")
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> cancel(@PathVariable @Parameter(description = "Invitation ID") UUID id) {
        invitationService.cancel(id);
        return ResponseEntity.noContent().build();
    }
}
