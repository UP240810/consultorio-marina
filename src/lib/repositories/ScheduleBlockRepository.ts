import type { SupabaseClient } from "@supabase/supabase-js";
import type { ScheduleBlock } from "@/types";

export interface IScheduleBlockRepository {
  findOverlapping(from: string, to: string): Promise<ScheduleBlock[]>;
  create(data: { starts_at: string; ends_at: string; reason: string | null }): Promise<ScheduleBlock>;
  delete(id: string): Promise<void>;
}

export class SupabaseScheduleBlockRepository implements IScheduleBlockRepository {
  constructor(private readonly db: SupabaseClient) {}

  async findOverlapping(from: string, to: string): Promise<ScheduleBlock[]> {
    const { data, error } = await this.db
      .from("schedule_blocks")
      .select("*")
      .lt("starts_at", to)
      .gt("ends_at", from)
      .order("starts_at", { ascending: true });
    if (error) throw error;
    return data as ScheduleBlock[];
  }

  async create(data: { starts_at: string; ends_at: string; reason: string | null }): Promise<ScheduleBlock> {
    const { data: created, error } = await this.db.from("schedule_blocks").insert(data).select().single();
    if (error) throw error;
    return created as ScheduleBlock;
  }

  async delete(id: string): Promise<void> {
    const { error } = await this.db.from("schedule_blocks").delete().eq("id", id);
    if (error) throw error;
  }
}
