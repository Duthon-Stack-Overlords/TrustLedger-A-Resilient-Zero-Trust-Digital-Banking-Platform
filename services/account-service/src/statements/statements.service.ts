import { Injectable } from "@nestjs/common";
import { stringify } from "csv-stringify/sync";
import PDFDocument from "pdfkit";
import { PrismaService } from "../prisma/prisma.service";
import { AccountsService } from "../accounts/accounts.service";
import { StatementQueryDto } from "./dto/statement-query.dto";

@Injectable()
export class StatementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accountsService: AccountsService,
  ) {}

  private async loadTransactions(accountId: string, ownerSub: string, query: StatementQueryDto) {
    const account = await this.accountsService.getOwnedAccountOrThrow(accountId, ownerSub);
    const transactions = await this.prisma.transaction.findMany({
      where: {
        accountId,
        ...(query.from || query.to
          ? {
              occurredAt: {
                ...(query.from ? { gte: new Date(query.from) } : {}),
                ...(query.to ? { lte: new Date(query.to) } : {}),
              },
            }
          : {}),
      },
      orderBy: { occurredAt: "asc" },
    });
    return { account, transactions };
  }

  async generateCsv(accountId: string, ownerSub: string, query: StatementQueryDto): Promise<Buffer> {
    const { account, transactions } = await this.loadTransactions(accountId, ownerSub, query);
    const rows = transactions.map((t) => ({
      date: t.occurredAt.toISOString(),
      description: t.description,
      direction: t.direction,
      amount: (Number(t.amountCents) / 100).toFixed(2),
      runningBalance: (Number(t.runningBalanceCents) / 100).toFixed(2),
    }));
    const csv = stringify(rows, {
      header: true,
      columns: ["date", "description", "direction", "amount", "runningBalance"],
    });
    return Buffer.from(`Account,${account.accountNumber}\n${csv}`);
  }

  async generatePdf(accountId: string, ownerSub: string, query: StatementQueryDto): Promise<Buffer> {
    const { account, transactions } = await this.loadTransactions(accountId, ownerSub, query);

    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 40 });
      const chunks: Buffer[] = [];
      doc.on("data", (chunk: Buffer) => chunks.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      doc.fontSize(18).text("TrustLedger Statement", { align: "left" });
      doc.moveDown(0.5);
      doc.fontSize(11).text(`Account: ${account.accountNumber}`);
      doc.text(`Period: ${query.from ?? "account start"} — ${query.to ?? "present"}`);
      doc.moveDown();

      transactions.forEach((t) => {
        const amount = (Number(t.amountCents) / 100).toFixed(2);
        const sign = t.direction === "DEBIT" ? "-" : "+";
        doc
          .fontSize(10)
          .text(`${t.occurredAt.toISOString().slice(0, 10)}  ${t.description}  ${sign}${amount}`);
      });

      doc.end();
    });
  }
}
