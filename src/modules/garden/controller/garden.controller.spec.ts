import { GardenController } from './garden.controller';

jest.mock('@app/modules/auth/guards/jwt-auth/jwt-auth.guard', () => ({
  JwtAuthGuard: class {},
}));
jest.mock('@nestjs/config', () => ({ ConfigService: class {} }));

describe('GardenController', () => {
  const service = {
    active: jest.fn(),
    all: jest.fn(),
    create: jest.fn(),
    activate: jest.fn(),
    species: jest.fn(),
  };
  const controller = new GardenController(service);
  beforeEach(() => jest.clearAllMocks());
  it('species delega al servicio', async () => {
    service.species.mockResolvedValue(null);
    await controller.species();
    expect(service.species).toHaveBeenCalledWith();
  });
  it('create delega al servicio', async () => {
    service.create.mockResolvedValue(null);
    await controller.create('id-1', {
      skillId: 'skill-1',
      speciesCode: 'sunflower',
    });
    expect(service.create).toHaveBeenCalledWith('id-1', {
      skillId: 'skill-1',
      speciesCode: 'sunflower',
    });
  });
  it('all delega al servicio', async () => {
    service.all.mockResolvedValue(null);
    await controller.all('id-1');
    expect(service.all).toHaveBeenCalledWith('id-1');
  });
  it('active delega al servicio', async () => {
    service.active.mockResolvedValue(null);
    await controller.active('id-1');
    expect(service.active).toHaveBeenCalledWith('id-1');
  });
  it('activate delega al servicio', async () => {
    service.activate.mockResolvedValue(null);
    await controller.activate('id-1', 'plant-1');
    expect(service.activate).toHaveBeenCalledWith('id-1', 'plant-1');
  });
  it('active sin planta comunica su ausencia', async () => {
    service.active.mockResolvedValue(null);
    const response = await controller.active('id-1');
    expect(response.message).toBe('No hay una planta seleccionada');
  });

  it('active comunica cuando sí hay una planta seleccionada', async () => {
    const plant = { id: 'plant-1' };
    service.active.mockResolvedValue(plant);

    await expect(controller.active('id-1')).resolves.toEqual({
      message: 'Planta activa encontrada',
      data: plant,
    });
  });

  it('cubre fallbacks de metadata cuando faltan tipos en runtime', () => {
    const mockedModules = [
      '@modules/garden/service/garden.service',
      '@modules/garden/dto/create-plant.dto',
    ];
    try {
      jest.isolateModules(() => {
        jest.doMock(mockedModules[0], () => ({ GardenService: undefined }));
        jest.doMock(mockedModules[1], () => ({ CreatePlantDto: undefined }));
        const { GardenController: ControllerWithoutMetadataTypes } =
          jest.requireActual<typeof import('./garden.controller')>(
            './garden.controller',
          );

        expect(
          new ControllerWithoutMetadataTypes(service as never),
        ).toBeInstanceOf(ControllerWithoutMetadataTypes);
      });
    } finally {
      mockedModules.forEach((moduleName) => jest.dontMock(moduleName));
    }
  });
});
