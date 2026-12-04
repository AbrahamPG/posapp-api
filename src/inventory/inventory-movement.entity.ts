import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from "typeorm";
import { Product } from "../catalog/products/product.entity.js";

export enum InventoryMovementType {
    ENTRY = 'ENTRY',
    EXIT = 'EXIT',
    ADJUSTMENT = 'ADJUSTMENT', // Ajuste de inventario, puede ser positivo o negativo
}


@Entity('inventory_movements')
export class InventoryMovement {
    @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  tenantId: string;

  @ManyToOne(() => Product, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'productId' })
  product: Relation<Product>;

  @Column({ type: 'varchar', length: 20 })
  type: InventoryMovementType;

  // Diferencia del movimiento: positiva para entradas,
  // negativa para salidas. Un ajuste puede ser positivo o negativo.
  @Column({ type: 'integer' })
  quantity: number;

  @Column({ type: 'integer', nullable: true })
  previousQuantity: number | null;

  @Column({ type: 'integer' })
  newQuantity: number;

  @Column({ type: 'varchar', length: 250, nullable: true })
  reason: string | null;

  @Column({ type: 'varchar', nullable: true })
  createdBy: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

}