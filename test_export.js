
const { examImportApi } = require('./src/lib/api');

async function testExport() {
  try {
    console.log("Fetching export...");
    const data = await examImportApi.export({ department_id: 1 });
    console.log(JSON.stringify(data, null, 2).slice(0, 1000));
  } catch (error) {
    console.error("Error:", error);
  }
}

testExport();
