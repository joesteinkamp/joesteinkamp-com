---
title: UX Audit Skill
year: 2026
role: Open Source
summary: A Claude Code skill that audits UI screenshots against 15 UX heuristics frameworks — Nielsen, WCAG, Fitts's Law, Gestalt and more — producing severity-rated findings, calibrated 0–100 scores, annotated screenshots, and a self-contained HTML report.
stack: [AI, Claude Code, Python, UX Research]
repo: https://github.com/joesteinkamp/ux-audit-skill
featured: false
accent: p1
order: 13
---

Install the skill, point it at any UI screenshot, and get a full heuristic audit with citable evidence. Every finding references at least one principle from a controlled vocabulary across 15 published frameworks — Nielsen's ten, WCAG, Fitts's Law, Gestalt, Cialdini, and ten more — and every contrast or size claim is backed by a measurement script, not a guess.

The output is an `audits/` folder with `findings.json`, a `summary.md` a human can skim, annotated screenshots that mark each finding, and a self-contained `report.html`. Scores run 0–100, calibrated against fixed bands so they're consistent across audits rather than clustering in the 70s.
