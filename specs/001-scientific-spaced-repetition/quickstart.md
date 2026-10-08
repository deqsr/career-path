# Quickstart & Verification Guide: Scientific Spaced Repetition

## Automated Verification

Run backend unit and integration tests:
```bash
pytest apps/api/tests/test_spaced_repetition.py -v
```

## Manual Verification Flow

1. **Card Generation**:
   - Complete Lesson 1 (`Вступ до Python`) and submit Quiz 1 via the UI.
   - Navigate to `/reviews`.
   - Verify that review cards are generated containing:
     - Theory concepts from Lesson 1.
     - Quiz question from Quiz 1.
     - Key interview point from Python Core module.

2. **Active Retrieval**:
   - Verify that the card prompt is displayed with answer hidden.
   - For a theory card: write notes in the retrieval box, click "Check Answer".
   - Verify that the reference explanation and key criteria appear.

3. **4-Button Grading & Relearning**:
   - Click "Again (1)".
   - Verify the card is appended to the current session queue.
   - Complete remaining cards until the failed card reappears.
   - Click "Good (3)".
   - Verify session completion summary appears with XP awarded and updated stats.

4. **Review Log Verification**:
   - Verify that SQLite table `review_logs` contains entries with correct ratings, duration, and new intervals.
