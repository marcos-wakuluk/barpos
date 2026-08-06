declare const BRAND: unique symbol;

/** Tipo nominal sobre uno estructural. Solo existe en compilacion. */
export type Branded<T, TBrand extends string> = T & { readonly [BRAND]: TBrand };

/**
 * Identificadores tipados por agregado.
 *
 * En un POS circulan decenas de ids `string` a la vez. Sin marcas nominales,
 * pasar un `productId` donde va un `categoryId` compila perfecto y explota en
 * runtime con datos reales. Con marcas, no compila. El costo es un cast en los
 * mappers, que es exactamente el borde donde corresponde pagarlo.
 */
export type SiteId = Branded<string, 'SiteId'>;
export type DeviceId = Branded<string, 'DeviceId'>;
export type UserId = Branded<string, 'UserId'>;
export type RoleId = Branded<string, 'RoleId'>;
export type CategoryId = Branded<string, 'CategoryId'>;
export type ProductId = Branded<string, 'ProductId'>;
export type CashSessionId = Branded<string, 'CashSessionId'>;
export type CashMovementId = Branded<string, 'CashMovementId'>;
export type SaleId = Branded<string, 'SaleId'>;
export type SaleLineId = Branded<string, 'SaleLineId'>;
export type PaymentId = Branded<string, 'PaymentId'>;
export type AuditLogId = Branded<string, 'AuditLogId'>;
export type BackupRecordId = Branded<string, 'BackupRecordId'>;
export type PrintJobId = Branded<string, 'PrintJobId'>;
export type TicketTemplateId = Branded<string, 'TicketTemplateId'>;

/**
 * Unico punto donde un string cualquiera se convierte en id tipado.
 * Se usa en mappers y en el composition root; nunca en el dominio.
 */
// El parametro de tipo aparece una sola vez a proposito: esta funcion ES el
// borde donde un string sin marca se convierte en id tipado. La alternativa
// seria repetir el cast en cada mapper, que es peor y menos rastreable.
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
export const asId = <T extends Branded<string, string>>(value: string): T => value as T;
