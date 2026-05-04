import { createClient } from '@supabase/supabase-js'
import fs from 'fs'
import path from 'path'

const envPath = path.resolve(process.cwd(), '.env.local')
const envContent = fs.readFileSync(envPath, 'utf8')

let supabaseUrl = ''
let supabaseKey = ''

envContent.split('\n').forEach(line => {
  if (line.startsWith('NEXT_PUBLIC_SUPABASE_URL=')) supabaseUrl = line.split('=')[1].trim().replace(/"/g, '')
  if (line.startsWith('NEXT_PUBLIC_SUPABASE_ANON_KEY=')) supabaseKey = line.split('=')[1].trim().replace(/"/g, '')
})

if (!supabaseUrl || !supabaseKey) {
  console.error("Missing Supabase credentials")
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey)

async function inspectTable(tableName) {
  const { data, error } = await supabase.from(tableName).select('*').limit(1)
  if (error) {
    console.error(`Error fetching ${tableName}:`, error.message)
  } else {
    console.log(`\nTable: ${tableName}`)
    if (data && data.length > 0) {
      console.log('Columns:', Object.keys(data[0]))
      console.log('Sample Data:', data[0])
    } else {
      console.log('Table is empty. Cannot infer schema from data.')
    }
  }
}

async function main() {
  await inspectTable('vehicles')
  await inspectTable('vehicle_listings')
  await inspectTable('vehicle_features')
  await inspectTable('dealers')
}

main()
