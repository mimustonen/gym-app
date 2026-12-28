const SHEET_ID = '1gADg6uV60PiAgCXG5KercumVXZID10nbaDT9WvH4y-Y';
const SECRET_TOKEN = 'Orvo666!';

function doGet(e) {
  if (e.parameter.token !== SECRET_TOKEN) {
    return response({ error: 'Unauthorized' });
  }
  
  const action = e.parameter.action;
  if (action === 'getExercises') return getExercises();
  if (action === 'getWorkouts') return getWorkouts();
  
  return response({ error: 'Unknown action' });
}

function doPost(e) {
  const data = JSON.parse(e.postData.contents);
  
  if (data.token !== SECRET_TOKEN) {
    return response({ error: 'Unauthorized' });
  }
  
  if (data.action === 'addSet') return addSet(data);
  
  return response({ error: 'Unknown action' });
}

function getExercises() {
  const sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName('Liikkeet');
  const rows = sheet.getRange('A2:A1000').getValues();
  const exercises = rows.map(r => r[0]).filter(r => r !== '');
  return response({ exercises });
}

function getWorkouts() {
  const sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName('Treenikirja');
  const rows = sheet.getRange('A2:D1000').getValues();
  const workouts = rows
    .filter(r => r[0] !== '')
    .map(r => ({
      date: formatDate(r[0]),
      exercise: r[1],
      reps: r[2],
      weight: r[3]
    }));
  return response({ workouts });
}

function addSet(data) {
  const sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName('Treenikirja');
  const today = formatDate(new Date());
  sheet.appendRow([today, data.exercise, data.reps, data.weight]);
  return response({ success: true });
}

function formatDate(date) {
  const d = new Date(date);
  return Utilities.formatDate(d, 'Europe/Helsinki', 'yyyy-MM-dd');
}

function response(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
