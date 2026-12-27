# Expense Tracker

An offline-first mobile app for tracking income, expenses and budgets, built with React Native and Expo. Developed with AI assistance (Manus).

**Live demo:** https://expensetrk-9vdpakjp.manus.space

## Features

- Log, edit and delete income and expense entries by category
- Search and filter transaction history
- Attach a receipt photo to a transaction
- Pre-fill a transaction from UPI payment details
- Set monthly budgets by category, with alerts
- View spending insights, trends and monthly summaries
- Export transactions, category spending and summaries as CSV
- Export transaction and category spending reports as PDF
- Daily reminder notifications
- Light and dark themes

Transaction data is stored on the device with AsyncStorage.

## Tech stack

- React Native and Expo SDK 54
- TypeScript
- Expo Router
- NativeWind
- tRPC and Express
- Vitest
- pnpm

## Run it locally

```bash
pnpm install
pnpm dev
```

Run the tests:

```bash
pnpm test
```
