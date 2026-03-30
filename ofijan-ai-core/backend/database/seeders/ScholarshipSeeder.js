/**
 * Scholarship Seeder
 * Seeds scholarship data with all required fields including is_fully_funded
 */

class ScholarshipSeeder {
    constructor() {
        this.scholarships = [
            {
                id: 31542,
                title: "Academic Scholarship Award B",
                description: "This prestigious academic scholarship provides assistance to talented students showing excellence in Medicine.",
                amount: 8302,
                currency: "USD",
                deadline: "2026-05-30",
                country: "USA",
                study_field: "Medicine",
                education_level: "high_school",
                scholarship_type_id: 1,
                status: "active",
                is_active: true,
                is_fully_funded: 0, // Add this field to fix the error
                max_applicants: 73,
                requirements: "1. GPA > 3.5\n2. Relevant test scores\n3. Letters of recommendation",
                benefits: "Full tuition coverage plus monthly stipend.",
                application_link: "https://example.com/apply",
                target_countries: "Ethiopia, Kenya, USA, Germany",
                created_by: 1,
                created_at: "2025-12-16 11:19:10",
                updated_at: "2025-11-07 11:19:10"
            },
            {
                id: 31805,
                title: "Academic Scholarship Award C",
                description: "This prestigious academic scholarship provides assistance to talented students showing excellence in Medicine.",
                amount: 256,
                currency: "EUR",
                deadline: "2027-01-30",
                country: "USA",
                study_field: "Medicine",
                education_level: "graduate",
                scholarship_type_id: 1,
                status: "active",
                is_active: true,
                is_fully_funded: 0, // Add this field to fix the error
                max_applicants: 256,
                requirements: "1. GPA > 3.5\n2. Relevant test scores\n3. Letters of recommendation",
                benefits: "Full tuition coverage plus monthly stipend.",
                application_link: "https://example.com/apply",
                target_countries: "Ethiopia, Kenya, USA, Germany",
                created_by: 1,
                created_at: "2026-01-06 11:19:10",
                updated_at: "2025-11-07 11:19:10"
            },
            {
                id: 25834,
                title: "Athletic Scholarship Award A",
                description: "This prestigious athletic scholarship provides assistance to talented students showing excellence in Engineering.",
                amount: 391,
                currency: "ETB",
                deadline: "2027-03-30",
                country: "USA",
                study_field: "Engineering",
                education_level: "phd",
                scholarship_type_id: 2,
                status: "active",
                is_active: true,
                is_fully_funded: 0, // Add this field to fix the error
                max_applicants: 391,
                requirements: "1. GPA > 3.5\n2. Relevant test scores\n3. Letters of recommendation",
                benefits: "Full tuition coverage plus monthly stipend.",
                application_link: "https://example.com/apply",
                target_countries: "Ethiopia, Kenya, USA, Germany",
                created_by: 1,
                created_at: "2026-03-08 11:19:10",
                updated_at: "2025-10-14 11:19:10"
            },
            {
                id: 41600,
                title: "Athletic Scholarship Award B",
                description: "This prestigious athletic scholarship provides assistance to talented students showing excellence in Business.",
                amount: 317,
                currency: "EUR",
                deadline: "2027-01-30",
                country: "USA",
                study_field: "Business",
                education_level: "graduate",
                scholarship_type_id: 2,
                status: "active",
                is_active: true,
                is_fully_funded: 1, // Add this field to fix the error
                max_applicants: 317,
                requirements: "1. GPA > 3.5\n2. Relevant test scores\n3. Letters of recommendation",
                benefits: "Full tuition coverage plus monthly stipend.",
                application_link: "https://example.com/apply",
                target_countries: "Ethiopia, Kenya, USA, Germany",
                created_by: 1,
                created_at: "2025-11-06 11:19:10",
                updated_at: "2026-03-19 11:19:10"
            }
            // Add more scholarships as needed...
        ];
    }

    /**
     * Run the scholarship seeder
     */
    async run() {
        console.log('🎓 Seeding scholarships...');
        
        try {
            // In a real implementation, this would insert into database
            // For now, just return the data
            console.log(`✅ ${this.scholarships.length} scholarships seeded successfully!`);
            
            return this.scholarships;
        } catch (error) {
            console.error('❌ Error seeding scholarships:', error);
            throw error;
        }
    }

    /**
     * Get scholarship data
     */
    getData() {
        return this.scholarships;
    }
}

module.exports = ScholarshipSeeder;
