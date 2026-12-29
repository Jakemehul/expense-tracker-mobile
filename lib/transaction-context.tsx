import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Transaction, Category, DEFAULT_CATEGORIES } from "./types";
import { categoryShares } from "./category-share";

interface TransactionContextType {
  transactions: Transaction[];
  categories: Category[];
  addTransaction: (transaction: Omit<Transaction, "id" | "createdAt">) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  updateTransaction: (id: string, transaction: Partial<Transaction>) => Promise<void>;
  addCategory: (category: Omit<Category, "id">) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  getMonthlyStats: (year: number, month: number) => {
    totalIncome: number;
    totalExpense: number;
    netBalance: number;
    byCategory: Record<string, { amount: number; percentage: number; icon: string; color: string }>;
  };
  isLoading: boolean;
  loadError: boolean;
  reload: () => Promise<void>;
  clearTransactions: () => Promise<void>;
}

const TransactionContext = createContext<TransactionContextType | undefined>(undefined);

const TRANSACTIONS_KEY = "@expense_tracker_transactions";
const CATEGORIES_KEY = "@expense_tracker_categories";

export function TransactionProvider({ children }: { children: React.ReactNode }) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [isLoading, setIsLoading] = useState(true);

  const [loadError, setLoadError] = useState(false);
  // Stays false until saved data has been read, so a failed load can never be overwritten
  const canWrite = useRef(false);

  const assertCanWrite = () => {
    if (!canWrite.current) throw new Error("Saved data is not loaded yet");
  };

  const loadData = async () => {
      try {
        const [transactionsData, categoriesData] = await Promise.all([
          AsyncStorage.getItem(TRANSACTIONS_KEY),
          AsyncStorage.getItem(CATEGORIES_KEY),
        ]);

        if (transactionsData) {
          const parsed = JSON.parse(transactionsData);
          setTransactions(
            parsed.map((t: any) => ({
              ...t,
              amount: Number.isFinite(t.amount) ? t.amount : 0, // older bad saves
              date: new Date(t.date),
              createdAt: new Date(t.createdAt),
            }))
          );
        }

        if (categoriesData) {
          const savedCategories = JSON.parse(categoriesData);
          // Merge saved categories with new default categories to ensure new ones are included
          const mergedCategories = [
            ...savedCategories,
            ...DEFAULT_CATEGORIES.filter(
              (defaultCat) => !savedCategories.some((saved: Category) => saved.id === defaultCat.id)
            ),
          ];
          setCategories(mergedCategories);
          // Update storage with merged categories
          await AsyncStorage.setItem(CATEGORIES_KEY, JSON.stringify(mergedCategories));
        } else {
          // Save default categories if none exist
          await AsyncStorage.setItem(CATEGORIES_KEY, JSON.stringify(DEFAULT_CATEGORIES));
        }
        canWrite.current = true;
        setLoadError(false);
      } catch (error) {
        console.error("Error loading data:", error);
        setLoadError(true);
      } finally {
        setIsLoading(false);
      }
  };

  // Load data from AsyncStorage on mount
  useEffect(() => {
    loadData();
  }, []);

  const clearTransactions = async () => {
    await AsyncStorage.removeItem(TRANSACTIONS_KEY);
    setTransactions([]);
    canWrite.current = true;
    setLoadError(false);
  };

  const addTransaction = async (transaction: Omit<Transaction, "id" | "createdAt">) => {
    assertCanWrite();
    const newTransaction: Transaction = {
      ...transaction,
      id: Date.now().toString(),
      createdAt: new Date(),
    };

    const updated = [...transactions, newTransaction];
    setTransactions(updated);
    await AsyncStorage.setItem(TRANSACTIONS_KEY, JSON.stringify(updated));
  };

  const deleteTransaction = async (id: string) => {
    assertCanWrite();
    const updated = transactions.filter((t) => t.id !== id);
    setTransactions(updated);
    await AsyncStorage.setItem(TRANSACTIONS_KEY, JSON.stringify(updated));
  };

  const updateTransaction = async (id: string, updates: Partial<Transaction>) => {
    assertCanWrite();
    const updated = transactions.map((t) => (t.id === id ? { ...t, ...updates } : t));
    setTransactions(updated);
    await AsyncStorage.setItem(TRANSACTIONS_KEY, JSON.stringify(updated));
  };

  const addCategory = async (category: Omit<Category, "id">) => {
    assertCanWrite();
    const newCategory: Category = {
      ...category,
      id: Date.now().toString(),
    };

    const updated = [...categories, newCategory];
    setCategories(updated);
    await AsyncStorage.setItem(CATEGORIES_KEY, JSON.stringify(updated));
  };

  const deleteCategory = async (id: string) => {
    assertCanWrite();
    const updated = categories.filter((c) => c.id !== id);
    setCategories(updated);
    await AsyncStorage.setItem(CATEGORIES_KEY, JSON.stringify(updated));
  };

  const getMonthlyStats = (year: number, month: number) => {
    const monthTransactions = transactions.filter((t) => {
      const tDate = new Date(t.date);
      return tDate.getFullYear() === year && tDate.getMonth() === month;
    });

    const totalIncome = monthTransactions
      .filter((t) => t.type === "income")
      .reduce((sum, t) => sum + t.amount, 0);

    const totalExpense = monthTransactions
      .filter((t) => t.type === "expense")
      .reduce((sum, t) => sum + t.amount, 0);

    const byCategory: Record<string, { amount: number; percentage: number; icon: string; color: string }> = {};

    monthTransactions.forEach((t) => {
      if (!byCategory[t.category]) {
        const cat = categories.find((c) => c.id === t.category);
        byCategory[t.category] = {
          amount: 0,
          percentage: 0,
          icon: cat?.icon || "📌",
          color: cat?.color || "#9BA1A6",
        };
      }
      byCategory[t.category].amount += t.amount;
    });

    // Percentages: expenses against total expense, income against total income
    Object.keys(byCategory).forEach((key) => {
      const type = monthTransactions.find((t) => t.category === key)!.type;
      byCategory[key].percentage = categoryShares(byCategory[key].amount, type, totalIncome, totalExpense);
    });

    return {
      totalIncome,
      totalExpense,
      netBalance: totalIncome - totalExpense,
      byCategory,
    };
  };

  return (
    <TransactionContext.Provider
      value={{
        transactions,
        categories,
        addTransaction,
        deleteTransaction,
        updateTransaction,
        addCategory,
        deleteCategory,
        getMonthlyStats,
        isLoading,
        loadError,
        reload: loadData,
        clearTransactions,
      }}
    >
      {children}
    </TransactionContext.Provider>
  );
}

export function useTransactions() {
  const context = useContext(TransactionContext);
  if (context === undefined) {
    throw new Error("useTransactions must be used within a TransactionProvider");
  }
  return context;
}
