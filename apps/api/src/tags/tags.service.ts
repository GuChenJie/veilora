import { BadRequestException, Injectable } from "@nestjs/common";
import { and, eq, inArray } from "drizzle-orm";
import { Database, type Transaction } from "../database/database.module";
import { tagLabels, tags } from "../database/schema";

@Injectable()
export class TagsService {
  constructor(private readonly database: Database) {}
  async list() {
    const rows = await this.database.db
      .select({
        id: tags.id,
        code: tags.code,
        group: tags.groupCode,
        locale: tagLabels.locale,
        label: tagLabels.label,
      })
      .from(tags)
      .leftJoin(tagLabels, eq(tagLabels.tagId, tags.id))
      .orderBy(tags.code);
    const byId = new Map<
      string,
      {
        id: string;
        code: string;
        group: string;
        labels: Record<string, string>;
      }
    >();
    for (const { id, code, group, locale, label } of rows) {
      const entry = byId.get(id) ?? { id, code, group, labels: {} };
      if (locale && label) entry.labels[locale] = label;
      byId.set(id, entry);
    }
    return [...byId.values()];
  }
  async validate(tx: Transaction, ids: string[], product = false) {
    if (!ids.length) return;
    const found = await tx
      .select({ id: tags.id })
      .from(tags)
      .where(
        and(
          inArray(tags.id, ids),
          product ? eq(tags.groupCode, "occasion") : undefined,
        ),
      );
    if (found.length !== ids.length)
      throw new BadRequestException("Select distinct, allowed preset tags");
  }
}
