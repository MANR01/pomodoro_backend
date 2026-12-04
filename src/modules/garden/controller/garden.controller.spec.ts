// Keep the development guard outside these controller unit tests.
// Guard authorization is covered in its dedicated spec.
jest.mock('@modules/skills/guards/development-only.guard', () => ({
  DevelopmentOnlyGuard: class DevelopmentOnlyGuard {},
}));

import { GardenController } from './garden.controller';
import { GardenService } from '@modules/garden/service/garden.service';

describe('GardenController', () => {
  const userId = 'user-1';
  const plantId = 'plant-1';
  const species = [{ code: 'sunflower' }];
  const plant = { id: plantId, status: 'active' };
  const garden = {
    species: jest.fn(),
    create: jest.fn(),
    all: jest.fn(),
    active: jest.fn(),
    activate: jest.fn(),
  };
  const controller = new GardenController(garden as unknown as GardenService);

  beforeEach(() => jest.resetAllMocks());

  it('devuelve el catálogo', async () => {
    garden.species.mockResolvedValue(species);
    await expect(controller.species()).resolves.toEqual({
      message: 'Especies disponibles',
      data: species,
    });
  });
  it('registra una planta', async () => {
    const dto = { skillId: 'skill-1', speciesCode: 'sunflower' };
    garden.create.mockResolvedValue(plant);
    await expect(controller.create(userId, dto)).resolves.toEqual({
      message: 'Planta registrada',
      data: plant,
    });
    expect(garden.create).toHaveBeenCalledWith(userId, dto);
  });
  it('consulta el jardín', async () => {
    garden.all.mockResolvedValue([plant]);
    await expect(controller.all(userId)).resolves.toEqual({
      message: 'Jardín consultado',
      data: [plant],
    });
  });
  it('informa cuando hay planta activa', async () => {
    garden.active.mockResolvedValue(plant);
    await expect(controller.active(userId)).resolves.toEqual({
      message: 'Planta activa encontrada',
      data: plant,
    });
  });
  it('informa cuando no hay planta seleccionada', async () => {
    garden.active.mockResolvedValue(null);
    await expect(controller.active(userId)).resolves.toEqual({
      message: 'No hay una planta seleccionada',
      data: null,
    });
  });
  it('permite seleccionar una planta', async () => {
    garden.activate.mockResolvedValue(plant);
    await expect(controller.activate(userId, plantId)).resolves.toEqual({
      message: 'Planta seleccionada',
      data: plant,
    });
    expect(garden.activate).toHaveBeenCalledWith(userId, plantId);
  });
  it('propaga los errores del servicio', async () => {
    garden.create.mockRejectedValue(new Error('Error de persistencia'));
    await expect(
      controller.create(userId, { skillId: 'skill', speciesCode: 'oak' }),
    ).rejects.toThrow('Error de persistencia');
  });
});
