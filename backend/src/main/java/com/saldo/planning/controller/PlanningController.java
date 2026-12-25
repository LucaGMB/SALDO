package com.saldo.planning.controller;

import com.saldo.planning.dto.*;
import com.saldo.planning.service.ActivityService;
import com.saldo.planning.service.PlanningService;
import com.saldo.planning.service.SavingsService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Tag(name = "Planning", description = "Free until payday, activity, savings and goals")
@RestController
@RequestMapping("/api/v1/planning")
@RequiredArgsConstructor
public class PlanningController {

    private final PlanningService planningService;
    private final ActivityService activityService;
    private final SavingsService savingsService;

    @GetMapping("/summary")
    public SummaryDto summary() {
        return planningService.summary();
    }

    @GetMapping("/activity")
    public List<ActivityDto> activity(@RequestParam LocalDate start, @RequestParam LocalDate end) {
        return activityService.list(start, end);
    }

    @GetMapping("/settings")
    public PlanningSettingsDto settings() {
        return planningService.getSettings();
    }

    @PutMapping("/settings")
    public PlanningSettingsDto updateSettings(@Valid @RequestBody PlanningSettingsDto req) {
        return planningService.updateSettings(req);
    }

    @GetMapping("/savings")
    public SavingsDto savings() {
        return savingsService.get();
    }

    @PostMapping("/savings/entries")
    @ResponseStatus(HttpStatus.CREATED)
    public void addEntry(@Valid @RequestBody SavingsEntryRequest req) {
        savingsService.addEntry(req);
    }

    @DeleteMapping("/savings/entries/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteEntry(@PathVariable UUID id) {
        savingsService.deleteEntry(id);
    }

    @PostMapping("/goals")
    @ResponseStatus(HttpStatus.CREATED)
    public void addGoal(@Valid @RequestBody SavingsGoalRequest req) {
        savingsService.addGoal(req);
    }

    @PutMapping("/goals/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void updateGoal(@PathVariable UUID id, @Valid @RequestBody SavingsGoalRequest req) {
        savingsService.updateGoal(id, req);
    }

    @DeleteMapping("/goals/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteGoal(@PathVariable UUID id) {
        savingsService.deleteGoal(id);
    }

    @PutMapping("/goals/order")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void orderGoals(@RequestBody List<UUID> ids) {
        savingsService.orderGoals(ids);
    }
}
