import { expect, test } from 'vitest'
import { version } from 'react'

test('React runtime loads', () => expect(Number(version.split('.')[0])).toBeGreaterThanOrEqual(19))
