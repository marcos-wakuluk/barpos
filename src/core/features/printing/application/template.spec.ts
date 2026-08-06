import { describe, expect, it } from 'vitest';
import { asId, type SiteId } from '../../../shared/kernel/branded-id.js';
import { SequentialIdGenerator } from '../../../shared/kernel/id.js';
import { isErr, unwrap } from '../../../shared/kernel/result.js';
import { InMemoryTicketTemplateRepository } from '../testing/template.doubles.js';
import { GetOrCreateTemplateUseCase } from './get-or-create-template.usecase.js';
import { UpdateTemplateUseCase } from './update-template.usecase.js';

const SITE = asId<SiteId>('site-1');

describe('GetOrCreateTemplateUseCase', () => {
  it('crea una plantilla por defecto si no existe ninguna', async () => {
    const templates = new InMemoryTicketTemplateRepository();
    const get = new GetOrCreateTemplateUseCase({
      templates,
      ids: new SequentialIdGenerator('tpl'),
      siteId: SITE,
    });

    const template = unwrap(await get.execute());
    expect(template.isDefault).toBe(true);
    expect(templates.items.size).toBe(1);
  });

  it('devuelve la existente sin crear otra', async () => {
    const templates = new InMemoryTicketTemplateRepository();
    const get = new GetOrCreateTemplateUseCase({
      templates,
      ids: new SequentialIdGenerator('tpl'),
      siteId: SITE,
    });

    const first = unwrap(await get.execute());
    const second = unwrap(await get.execute());

    expect(second.id).toBe(first.id);
    expect(templates.items.size).toBe(1);
  });
});

describe('UpdateTemplateUseCase', () => {
  it('actualiza los campos provistos y conserva el resto', async () => {
    const templates = new InMemoryTicketTemplateRepository();
    const get = new GetOrCreateTemplateUseCase({
      templates,
      ids: new SequentialIdGenerator('tpl'),
      siteId: SITE,
    });
    await get.execute();

    const update = new UpdateTemplateUseCase({ templates, siteId: SITE });
    const updated = unwrap(await update.execute({ copies: 2, showCashier: true }));

    expect(updated.copies).toBe(2);
    expect(updated.showCashier).toBe(true);
    expect(updated.paperWidth).toBe('MM_58');
  });

  it('rechaza un numero de copias invalido', async () => {
    const templates = new InMemoryTicketTemplateRepository();
    await new GetOrCreateTemplateUseCase({
      templates,
      ids: new SequentialIdGenerator('tpl'),
      siteId: SITE,
    }).execute();

    const update = new UpdateTemplateUseCase({ templates, siteId: SITE });
    await expect(update.execute({ copies: 0 })).rejects.toThrow();
  });

  it('falla si todavia no hay plantilla', async () => {
    const templates = new InMemoryTicketTemplateRepository();
    const update = new UpdateTemplateUseCase({ templates, siteId: SITE });

    const result = await update.execute({ copies: 2 });
    expect(isErr(result) && result.error.code).toBe('TICKET_TEMPLATE_NOT_FOUND');
  });
});
