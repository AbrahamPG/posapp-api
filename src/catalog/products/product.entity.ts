import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { Category } from "../categories/category.entity.js";
import type { Relation } from "typeorm";


@Entity('products')
export class Product{

    @PrimaryGeneratedColumn('uuid')
    id: string

    @Column({length: 150})
    name: string

    @Column({type: 'text', nullable: true})
    description: string | null

    @Column({type: "integer"})
    priceCents: number

    @Column({type: 'varchar', length: 500, nullable: true})
    imageUrl: string | null

    @Column({default: false})
    agotado: boolean

    @Column({default: false})
    trackStock: boolean

    @Column({ type: 'integer', nullable: true })
    stockQuantity: number | null;

    @Column({ type: 'integer', default: 0 })
    minimumStock: number;

    @Column({default: true})
    isVisibleInCatalog: boolean

    @Column()
    tenantId: string

    @ManyToOne(()=>Category,{
        nullable: false,
        onDelete: 'RESTRICT'
    })
    @JoinColumn({name: 'categoryId'})
    category: Relation<Category> 

    @CreateDateColumn()
    createdAt: Date

    @UpdateDateColumn()
    updatedAt: Date

}