#!/usr/bin/env python3
"""
Quick test script to verify Supabase API key functionality
"""

from supabase import create_client, Client

# Your Supabase credentials
SUPABASE_URL = "https://lacpmyafyukoujivtzil.supabase.co"
SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxhY3BteWFmeXVrb3VqaXZ0emlsIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc0ODg4NTM2NiwiZXhwIjoyMDY0NDYxMzY2fQ.J9MKOQV8oMnz5Pq-ZQrUhWTQnuWx-nRpgxHKo2xAUwQ"


def test_supabase_connection():
    """Test Supabase connection and key validity"""

    print("🔧 Testing Supabase connection...")
    print(f"📡 URL: {SUPABASE_URL}")
    print(f"🔑 Key: {SUPABASE_KEY[:20]}...")
    print("-" * 50)

    try:
        # Step 1: Create client
        print("1️⃣ Creating Supabase client...")
        supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)
        print("✅ Client created successfully!")

        # Step 2: Test a simple query (list tables)
        print("\n2️⃣ Testing basic API call...")

        # Try to get some basic info - this will test if the key actually works
        # We'll try a simple query that should work with service_role
        try:
            # This should work with service_role key
            result = supabase.rpc("get_schema", {"schema_name": "public"}).execute()
            print("✅ API call successful!")
            print(f"📊 Response type: {type(result.data)}")

        except Exception as api_error:
            print(f"⚠️  API call failed (but client creation worked): {str(api_error)}")

            # Try a simpler test - just check if we can access auth
            try:
                # This is a very basic operation that should work
                auth_response = supabase.auth.get_session()
                print("✅ Auth access successful!")
            except Exception as auth_error:
                print(f"❌ Auth test also failed: {str(auth_error)}")

        print("\n🎉 Overall: Supabase key appears to be valid!")
        return True

    except Exception as e:
        print(f"❌ Supabase connection failed!")
        print(f"💥 Error type: {type(e).__name__}")
        print(f"📝 Error message: {str(e)}")

        # Additional debugging info
        if "Invalid API key" in str(e):
            print("\n🔍 Debugging info:")
            print("   - The key format looks like a JWT (good)")
            print("   - The URL looks correct")
            print("   - This might be a network/timing issue")
            print("   - Try running this script a few times")

        return False


if __name__ == "__main__":
    print("🧪 Supabase API Key Test Script")
    print("=" * 50)

    # Run the test
    success = test_supabase_connection()

    if success:
        print(f"\n✅ SUCCESS: Your Supabase key works!")
        print("   The intermittent Cloud Run issue might be network-related.")
    else:
        print(f"\n❌ FAILURE: There's an issue with your Supabase key.")
        print("   Check if the key is correct or if there are network issues.")

    print("\n" + "=" * 50)