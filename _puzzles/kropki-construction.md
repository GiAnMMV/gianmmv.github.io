---
title: Kropki Construction
creation_date: "2026-11-26"
difficulty: 3
order: 60
sudokupad_url: https://sudokupad.app/qv7le553ej
lmd_id: 000W8L
rules: |-
  - **Classic Sudoku:** Every row, column and 3x3 box must contain every number from 1 to 9.
  - **Kropki:** Two digits separated by a white dot are consecutive; two digits separated by a black dot have a 1:2 ratio.
  - **Chaos Construction:** There are 9 orthogonally continuous regions in which each digit from 1 to 9 occurs exactly once. These regions must be found, considering that:
      - no 2x2 square can belong entirely to one region;
      - a white kropki always sits on a region border;
      - a black kropki separates two digits belonging to the same region.
---