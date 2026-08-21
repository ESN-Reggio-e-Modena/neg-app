import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  writeBatch,
  Timestamp,
  serverTimestamp,
  QuerySnapshot,
  DocumentData,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { Match } from '@/types';

export {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  writeBatch,
  Timestamp,
  serverTimestamp,
  db,
};
export type { QuerySnapshot, DocumentData };

// ─── Helper ──────────────────────────────────────────────────────────────────
export function snapshot<T>(snap: QuerySnapshot<DocumentData>): T[] {
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as T));
}

// ─── Shared sort ─────────────────────────────────────────────────────────────
export function sortByDatetime(matches: Match[]): Match[] {
  return matches.sort((a, b) => (a.datetime ?? '').localeCompare(b.datetime ?? ''));
}

// ─── Current Edition Doc reference ───────────────────────────────────────────
export const currentEditionDoc = () => doc(db, 'settings', 'current');
