import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  UpdateDateColumn,
} from "typeorm";

export abstract class AuditEntity {
  @CreateDateColumn({ type: "timestamptz" })
  created: Date;

  @Column({ type: "varchar", nullable: true, length: 100 })
  createdBy: string | null;

  @UpdateDateColumn({ type: "timestamptz" })
  modified: Date;

  @Column({ type: "varchar", nullable: true, length: 100 })
  modifiedBy: string | null;

  @DeleteDateColumn({ type: "timestamptz", nullable: true })
  deleted: Date | null;

  @Column({ type: "varchar", nullable: true, length: 100 })
  deletedBy: string | null;
  @Column({ default: false })
  isDeleted: boolean;
}
