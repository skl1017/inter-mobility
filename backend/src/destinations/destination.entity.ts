import { Check, Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

// A partner university of the catalogue. Access conditions are fictional
// but consistent; identity and coordinates are real and sourced.
@Entity('destinations')
@Check('CHK_destinations_seats', 'seats > 0')
@Check('CHK_destinations_latitude', 'latitude BETWEEN -90 AND 90')
@Check('CHK_destinations_longitude', 'longitude BETWEEN -180 AND 180')
@Check('CHK_destinations_min_gpa', 'min_gpa BETWEEN 0 AND 4')
@Check(
  'CHK_destinations_min_english_score',
  'min_english_score BETWEEN 0 AND 990',
)
export class Destination {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column()
  city: string;

  @Column()
  country: string;

  @Column('double precision')
  latitude: number;

  @Column('double precision')
  longitude: number;

  @Column('integer')
  seats: number;

  @Column('double precision', { name: 'min_gpa' })
  minGpa: number;

  @Column('integer', { name: 'min_english_score' })
  minEnglishScore: number;

  // Public page the identity and coordinates were taken from.
  @Column('text', { name: 'source_url' })
  sourceUrl: string;
}
