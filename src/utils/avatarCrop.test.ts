import { describe, expect, it } from 'vitest';
import { dataUrlBytes, outputMimeFor } from './avatarCrop';

describe('outputMimeFor', () => {
  it('PNG лишається PNG, решта стає JPEG', () => {
    expect(outputMimeFor('data:image/png;base64,AAAA')).toBe('image/png');
    expect(outputMimeFor('data:image/jpeg;base64,AAAA')).toBe('image/jpeg');
    expect(outputMimeFor('data:image/jpg;base64,AAAA')).toBe('image/jpeg');
  });
});

describe('dataUrlBytes', () => {
  it('рахує розмір декодованого файлу', () => {
    const url = `data:image/png;base64,${btoa('\u0001\u0002\u0003\u0004\u0005')}`;

    expect(dataUrlBytes(url)).toBe(5);
  });

  it('враховує службові знаки = у кінці', () => {
    expect(dataUrlBytes(`data:image/png;base64,${btoa('ab')}`)).toBe(2);
    expect(dataUrlBytes(`data:image/png;base64,${btoa('abc')}`)).toBe(3);
    expect(dataUrlBytes(`data:image/png;base64,${btoa('abcd')}`)).toBe(4);
  });
});
