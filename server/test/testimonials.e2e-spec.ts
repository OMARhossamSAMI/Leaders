import { INestApplication } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { randomBytes } from 'crypto';
import * as request from 'supertest';
import sharp = require('sharp');
import { adminToken, bootApp } from './app';
import { Testimonial } from '../src/Schemas/testimonials.schema';

// The home page used to get every testimonial photo inside the JSON (3.2 MB on
// every visit, never cached). Now the list carries only a link to a small,
// cached photo.

/** A large PNG as a data URL, like the camera photos the admins upload: a
 * smooth picture with fine grain, which PNG can't squeeze. */
async function bigPhoto(size = 900): Promise<string> {
  const pixels = Buffer.alloc(size * size * 3);
  const grain = randomBytes(pixels.length);
  for (let i = 0; i < pixels.length; i++) {
    const px = Math.floor(i / 3);
    const x = px % size;
    const y = Math.floor(px / size);
    const base = ((x + y) * 200) / (2 * size) + (i % 3) * 20;
    pixels[i] = Math.max(0, Math.min(255, Math.round(base + (grain[i] % 17) - 8)));
  }
  const png = await sharp(pixels, { raw: { width: size, height: size, channels: 3 } })
    .png()
    .toBuffer();
  return `data:image/png;base64,${png.toString('base64')}`;
}

const binary = (res: any, cb: (err: Error | null, body: Buffer) => void) => {
  const chunks: Buffer[] = [];
  res.on('data', (c: Buffer) => chunks.push(c));
  res.on('end', () => cb(null, Buffer.concat(chunks)));
};

describe('Testimonial photos', () => {
  let app: INestApplication;
  let model: Model<Testimonial>;
  let shownId: string;
  let hiddenId: string;
  let photo: string;

  beforeAll(async () => {
    app = await bootApp();
    model = app.get(getModelToken(Testimonial.name));
    photo = await bigPhoto();
    const shown = await model.create({
      name: 'Test Parent',
      role: 'LIC Parent',
      description: 'A test testimonial.',
      profilePhoto: photo,
      on: true,
    });
    const hidden = await model.create({
      name: 'Hidden Parent',
      role: 'LIC Parent',
      description: 'Not on the site.',
      profilePhoto: photo,
      on: false,
    });
    shownId = String(shown._id);
    hiddenId = String(hidden._id);
  });

  afterAll(async () => {
    await app.close();
  });

  it('lists the shown testimonials without the photo itself', async () => {
    const res = await request(app.getHttpServer()).get('/testimonials/active');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    const [t] = res.body;
    expect(t.name).toBe('Test Parent');
    expect(t.profilePhoto).toBeUndefined();
    expect(t.photoUrl).toMatch(new RegExp(`^/testimonials/${shownId}/photo\\?v=\\d+$`));
    expect(JSON.stringify(res.body).length).toBeLessThan(2000);
    expect(photo.length).toBeGreaterThan(500_000);
  });

  it('serves a small WebP that browsers may keep', async () => {
    const list = await request(app.getHttpServer()).get('/testimonials/active');
    const res = await request(app.getHttpServer())
      .get(list.body[0].photoUrl)
      .buffer(true)
      .parse(binary);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/webp');
    expect(res.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(res.body.length).toBeLessThan(40_000);
    const meta = await sharp(res.body).metadata();
    expect(meta.format).toBe('webp');
    expect([meta.width, meta.height]).toEqual([240, 240]);
  });

  it('gives a new photo link when the photo is edited', async () => {
    const before = (await request(app.getHttpServer()).get('/testimonials/active')).body[0]
      .photoUrl;
    await new Promise((r) => setTimeout(r, 5));
    const token = await adminToken(app);
    await request(app.getHttpServer())
      .patch(`/testimonials/${shownId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ profilePhoto: await bigPhoto(60) }) // the test app keeps the default 100 KB body limit
      .expect(200);
    const after = (await request(app.getHttpServer()).get('/testimonials/active')).body[0]
      .photoUrl;
    expect(after).not.toBe(before);
    await request(app.getHttpServer()).get(after).expect(200);
  });

  it('has no photo for a hidden, missing or broken testimonial', async () => {
    const server = app.getHttpServer();
    await request(server).get(`/testimonials/${hiddenId}/photo`).expect(404);
    await request(server).get('/testimonials/64b000000000000000000000/photo').expect(404);
    await request(server).get('/testimonials/not-an-id/photo').expect(404);
    const broken = await model.create({
      name: 'Broken',
      role: 'LIC Parent',
      description: 'Bad photo.',
      profilePhoto: 'data:image/png;base64,AAAA',
      on: true,
    });
    await request(server).get(`/testimonials/${broken._id}/photo`).expect(404);
    await model.deleteOne({ _id: broken._id });
  });

  it('still gives the admin page the full photo', async () => {
    const res = await request(app.getHttpServer()).get('/testimonials');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    for (const t of res.body) expect(t.profilePhoto).toMatch(/^data:image\//);
  });
});
