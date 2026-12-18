import { JurnalTidakSeimbangError } from '../core/exceptions';

export interface DraftJournalLine {
  account_code: string;
  debit: number;
  credit: number;
}

/**
 * Validates double-entry bookkeeping invariant: total debit must equal total credit and be > 0.
 */
export function validateBalancedJournalLines(lines: DraftJournalLine[]): {
  totalDebit: number;
  totalCredit: number;
} {
  if (!Array.isArray(lines) || lines.length < 2) {
    throw new JurnalTidakSeimbangError('Jurnal double-entry minimal membutuhkan 2 baris akun.');
  }

  let totalDebit = 0;
  let totalCredit = 0;

  for (const line of lines) {
    const d = Number(line.debit) || 0;
    const c = Number(line.credit) || 0;
    if (d < 0 || c < 0) {
      throw new JurnalTidakSeimbangError('Nilai debit dan kredit tidak boleh negatif.');
    }
    if (d === 0 && c === 0) {
      throw new JurnalTidakSeimbangError('Setiap baris jurnal harus memiliki nilai debit atau kredit.');
    }
    if (d > 0 && c > 0) {
      throw new JurnalTidakSeimbangError('Satu baris akun tidak boleh memiliki debit dan kredit sekaligus.');
    }
    totalDebit += d;
    totalCredit += c;
  }

  if (totalDebit <= 0 || Math.abs(totalDebit - totalCredit) > 0.01) {
    throw new JurnalTidakSeimbangError(
      `Jurnal tidak seimbang: Total Debit (${totalDebit}) != Total Kredit (${totalCredit}).`,
    );
  }

  return { totalDebit, totalCredit };
}
