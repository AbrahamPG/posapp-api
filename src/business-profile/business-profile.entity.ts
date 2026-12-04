
import {
    Column,
    CreateDateColumn,
    Entity,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from "typeorm";

export enum OperationProfile {
    HOTEL = 'hotel',
    RESTAURANT = 'restaurant',
    TOURISM = 'tourism',
    GENERAL = 'general',
}

export interface BusinessLocation {
    countryCode: string | null;
    department: string | null;
    province: string | null;
    district: string | null;
    locality: string | null;
    address: string | null;
    latitude: number | null;
    longitude: number | null;
}

@Entity('business_profile')
export class BusinessProfile {

    @PrimaryGeneratedColumn('uuid')
    id: string;

    // ID de la organización de Better Auth.
    // Cada organización tiene un único perfil de negocio.
    @Column({ type: 'text', unique: true })
    tenantId: string;

    // Define el perfil operativo del establecimiento.
    @Column({
        type: 'enum',
        enum: OperationProfile,
        enumName: 'operation_profile_enum',
        default: OperationProfile.GENERAL,
    })
    operationProfile: OperationProfile;

    @Column({ type: 'text', nullable: true })
    description: string | null;

    // Ubicación geográfica y dirección del negocio.
    @Column({ type: 'jsonb', nullable: true })
    location: BusinessLocation | null;

    @Column({ type: 'varchar', length: 20, nullable: true })
    phone: string | null;

    @Column({ type: 'text', nullable: true })
    yapeQrImageUrl: string | null;

    // Imagen de fondo personalizable de la ficha pública.
    @Column({ type: 'text', nullable: true })
    coverImageUrl: string | null;

    // Máximo 5 fotos gratis o 15 con el módulo de catálogo.
    // El límite se validará en el servicio.
    @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
    photos: string[];

    // Ejemplo: { instagram: "...", facebook: "...", tiktok: "..." }
    @Column({ type: 'jsonb', nullable: true })
    socialLinks: Record<string, string> | null;

    @Column({ type: 'jsonb', nullable: true })
    openingHours: Record<string, { open: string; close: string }> | null;

    @Column({ type: 'boolean', default: false })
    isPublished: boolean;

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updatedAt: Date;
}
