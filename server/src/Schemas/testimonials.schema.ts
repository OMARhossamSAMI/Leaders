// src/testimonials/schemas/testimonials.schema.ts

import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type TestimonialDocument = Testimonial & Document;

// dateUpdated changes the photo link, so browsers fetch an edited photo again.
@Schema({ timestamps: { createdAt: 'dateCreated', updatedAt: 'dateUpdated' } })
export class Testimonial {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true })
  role: string;

  @Prop({ required: true })
  description: string;

  @Prop({ required: true })
  profilePhoto: string;

  @Prop()
  dateCreated: Date;

  @Prop()
  dateUpdated?: Date;

  @Prop({ default: false })
  on: boolean;

  @Prop({ default: false })
  off: boolean;
}

export const TestimonialSchema = SchemaFactory.createForClass(Testimonial);
