import { In } from "typeorm";
import { BadRequestException, Injectable } from "@nestjs/common";
import { Database, type Transaction } from "../database/database.module";
import { tagLabels, tags } from "../database/entities";

@Injectable()
export class TagsService {
  constructor(private readonly database: Database) {}
  async list() {
    const rows = await this.database.manager
      .getRepository(tags)
      .createQueryBuilder("tags")
      .select("tags.id", "id")
      .addSelect("tags.code", "code")
      .addSelect("tags.groupCode", "group")
      .addSelect("tagLabels.locale", "locale")
      .addSelect("tagLabels.label", "label")
      .leftJoin(
        tagLabels.options.name,
        "tagLabels",
        "tagLabels.tagId = tags.id",
      )
      .orderBy("tags.code", "ASC")
      .getRawMany<{
        id: string;
        code: string;
        group: string;
        locale: string | null;
        label: string | null;
      }>();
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
      .getRepository(tags)
      .find({
        where: { id: In(ids), ...(product ? { groupCode: "occasion" } : {}) },
        select: ["id"],
      });
    if (found.length !== ids.length)
      throw new BadRequestException("Select distinct, allowed preset tags");
  }
}
