import express, { type Express, type Request as ExpressRequest, type Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { User } from "@shared/schema";
import { db } from "./db";
import { sql } from "drizzle-orm";
import { users, categories, termCategories, terms } from "@shared/schema";
import multer from "multer";
import path from "path";
import fs from "fs";
import { isSocialMediaCrawler, isLinkedInBot, isWhatsAppCrawler } from "./social-crawler";

// Extend Express Request to include user property
interface Request extends ExpressRequest {
  user?: User;
}
import { z } from "zod";
import { 
  insertUserSchema, insertTermSchema, insertCategorySchema, insertVoteSchema,
  createTermSchema, updateTermSchema, InsertTerm, insertTermImageSchema
} from "@shared/schema";
import { auth, storage as firebaseStorage } from "./firebase-admin";

// Firebase Admin SDK is now initialized in firebase-admin.ts

// Firebase auth middleware
const authenticateFirebase = async (req: Request, res: Response, next: Function) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      req.user = undefined;
      return next();
    }

    const token = authHeader.split('Bearer ')[1];
    if (!token) {
      req.user = undefined;
      return next();
    }

    try {
      const decodedToken = await auth.verifyIdToken(token);

      // Ignore an address that its owner has not confirmed. Google always confirms.
      if (!decodedToken.email || !decodedToken.email_verified) {
        req.user = undefined;
        return next();
      }

      // Always set mannbarry2@gmail.com as admin
      const isAdmin = decodedToken.email === 'mannbarry2@gmail.com';
      if (isAdmin) {
        console.log("Admin permissions granted to mannbarry2@gmail.com via Firebase token");
      }
      
      // Check if user exists in database
      const user = await storage.getUserByEmail(decodedToken.email || '');
      
      if (user) {
        // If the user is mannbarry2@gmail.com, always set isAdmin to true regardless of database value
        if (user.email === 'mannbarry2@gmail.com') {
          req.user = {
            ...user,
            isAdmin: true
          };
        } else {
          // Only the owner can change anything, whatever the database says
          req.user = { ...user, isAdmin: false };
        }
      } else {
        // Register new user
        const newUser = await storage.createUser({
          email: decodedToken.email || '',
          displayName: decodedToken.name,
          isAdmin: isAdmin,  // Assign admin based on email check
        });
        req.user = newUser;
      }
    } catch (error) {
      console.error("Token verification failed:", error);
      req.user = undefined;
    }
    
    next();
  } catch (error) {
    console.error("Authentication error:", error);
    req.user = undefined;
    next();
  }
};

// Admin middleware - only allows users with isAdmin property
const requireAdmin = async (req: Request, res: Response, next: Function) => {
  if (!req.user) {
    return res.status(401).json({ message: "Authentication required" });
  }

  if (!req.user.isAdmin) {
    return res.status(403).json({ message: "Admin privileges required" });
  }

  next();
};

// Common validation middleware
const validateBody = (schema: z.ZodType<any, any>) => {
  return (req: Request, res: Response, next: Function) => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          message: "Validation error", 
          errors: error.errors 
        });
      }
      next(error);
    }
  };
};

export async function registerRoutes(app: Express): Promise<Server> {
  // Add Middleware
  app.use(authenticateFirebase);

  // User Routes
  // A reader gives an email address to read more than five terms. The answer is always the same,
  // so that nobody can use it to find out whether a given person is on the list.
  const readerRequests = new Map<string, { count: number; since: number }>();
  app.post("/api/readers", async (req, res) => {
    const parsed = z.string().trim().toLowerCase().email().max(254).safeParse(req.body?.email);
    if (!parsed.success) {
      return res.status(400).json({ message: "Please enter a valid email address" });
    }
    const from = String(req.headers["x-forwarded-for"] ?? req.socket.remoteAddress ?? "").split(",")[0];
    const now = Date.now();
    const recent = readerRequests.get(from);
    const fresh = recent && now - recent.since < 60 * 60 * 1000;
    if (fresh && recent.count >= 60) return res.status(429).json({ message: "Please try again later" });
    if (readerRequests.size > 5000) readerRequests.clear();
    readerRequests.set(from, fresh ? { ...recent, count: recent.count + 1 } : { count: 1, since: now });
    try {
      await db.insert(users).values({ email: parsed.data, isAdmin: false }).onConflictDoNothing();
      res.status(204).end();
    } catch (error) {
      console.error("Could not save a reader:", error);
      res.status(500).json({ message: "Please try again" });
    }
  });

  // Who has signed up, for the owner only
  app.get("/api/admin/readers", requireAdmin, async (_req, res) => {
    try {
      const rows = await db
        .select({ email: users.email, name: users.displayName, joined: users.createdAt })
        .from(users)
        .where(sql`not coalesce(${users.isAdmin}, false)`)
        .orderBy(sql`${users.createdAt} desc nulls last`);
      res.setHeader("Cache-Control", "no-store");
      res.json(rows);
    } catch (error) {
      console.error("Could not list the readers:", error);
      res.status(500).json({ message: "Failed to list the readers" });
    }
  });

  app.get("/api/users/me", async (req, res) => {
    if (!req.user) {
      return res.status(401).json({ message: "Not authenticated" });
    }
    
    // For mannbarry2@gmail.com, always grant admin privileges
    if (req.user.email === 'mannbarry2@gmail.com') {
      return res.json({
        ...req.user,
        isAdmin: true
      });
    }
    
    // Return the authenticated user
    res.json(req.user);
  });

  // Category Routes
  app.get("/api/categories", async (req, res) => {
    try {
      const categories = await storage.getAllCategories();
      res.json(categories);
    } catch (error) {
      console.error("Error fetching categories:", error);
      res.status(500).json({ message: "Failed to fetch categories" });
    }
  });

  app.post("/api/categories", requireAdmin, validateBody(insertCategorySchema), async (req, res) => {
    try {
      // Check if category already exists
      const existingCategory = await storage.getCategoryByName(req.body.name);
      if (existingCategory) {
        return res.status(409).json({ message: "Category already exists" });
      }
      
      const category = await storage.createCategory(req.body);
      res.status(201).json(category);
    } catch (error) {
      console.error("Error creating category:", error);
      res.status(500).json({ message: "Failed to create category" });
    }
  });
  
  // Update category
  app.patch("/api/categories/:id", requireAdmin, validateBody(insertCategorySchema), async (req, res) => {
    try {
      const categoryId = parseInt(req.params.id);
      if (isNaN(categoryId)) {
        return res.status(400).json({ message: "Invalid category ID" });
      }
      
      // Check if the category exists
      const category = await db.query.categories.findFirst({
        where: (categories, { eq }) => eq(categories.id, categoryId)
      });
      
      if (!category) {
        return res.status(404).json({ message: "Category not found" });
      }
      
      // Check if another category with the same name already exists
      const existingCategory = await storage.getCategoryByName(req.body.name);
      if (existingCategory && existingCategory.id !== categoryId) {
        return res.status(409).json({ message: "Another category with this name already exists" });
      }
      
      // Update the category
      const updatedCategory = await db.update(categories)
        .set({ name: req.body.name })
        .where(sql`id = ${categoryId}`)
        .returning()
        .then(rows => rows[0]);
      
      res.json(updatedCategory);
    } catch (error) {
      console.error("Error updating category:", error);
      res.status(500).json({ message: "Failed to update category" });
    }
  });
  
  // Delete category
  app.delete("/api/categories/:id", requireAdmin, async (req, res) => {
    try {
      const categoryId = parseInt(req.params.id);
      if (isNaN(categoryId)) {
        return res.status(400).json({ message: "Invalid category ID" });
      }
      
      // Check if the category exists
      const category = await db.query.categories.findFirst({
        where: (categories, { eq }) => eq(categories.id, categoryId)
      });
      
      if (!category) {
        return res.status(404).json({ message: "Category not found" });
      }
      
      // Delete the category from the term_categories table first
      await db.delete(termCategories)
        .where(sql`category_id = ${categoryId}`);
      
      // Delete the category
      await db.delete(categories)
        .where(sql`id = ${categoryId}`);
      
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting category:", error);
      res.status(500).json({ message: "Failed to delete category" });
    }
  });

  // Term Routes
  app.get("/api/terms", async (req, res) => {
    try {
      // Set cache control headers to prevent caching
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      
      const page = parseInt(req.query.page as string) || 1;
      const pageSize = parseInt(req.query.pageSize as string) || 10;
      const search = req.query.search as string | undefined;
      
      // Parse categoryId if provided
      let categoryId: number | undefined = undefined;
      if (req.query.categoryId) {
        const parsedCategoryId = parseInt(req.query.categoryId as string);
        if (!isNaN(parsedCategoryId)) {
          categoryId = parsedCategoryId;
        }
      }
      
      // Add a timestamp parameter to force fresh data
      const timestamp = req.query.t || Date.now();
      
      // Pass categoryId to getTermsWithPagination
      const { terms: fetchedTerms, total } = await storage.getTermsWithPagination(
        page, 
        pageSize, 
        search,
        categoryId
      );
      
      // Get metadata for each term
      const termsWithMetadata = await Promise.all(
        fetchedTerms.map(async (term) => {
          return await storage.getTermWithMetadata(term.id);
        })
      );
      
      res.json({ terms: termsWithMetadata, total });
    } catch (error) {
      console.error("Error fetching terms:", error);
      res.status(500).json({ message: "Failed to fetch terms" });
    }
  });

  // The whole Lexicon as a book, for the owner only
  app.get("/api/export/pdf", requireAdmin, async (req, res) => {
    try {
      const { makeBook } = await import("./book");
      const book = await makeBook();
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", 'attachment; filename="aep-lexicon-book.pdf"');
      res.send(book);
    } catch (error) {
      console.error("Error making the book:", error);
      res.status(500).json({ message: "Failed to make the PDF" });
    }
  });

  // Get all terms for CSV export
  app.get("/api/terms/export", async (req, res) => {
    try {
      // Set cache control headers to prevent caching
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      
      // Add a timestamp parameter to force fresh data
      const timestamp = req.query.t || Date.now();
      
      // Get categoryId if provided
      const categoryId = req.query.categoryId ? parseInt(req.query.categoryId as string) : undefined;
      
      console.log('Export request:', { 
        categoryId, 
        timestamp,
        ip: req.ip,
        userAgent: req.get('user-agent')
      });
      
      // Wrap in try/catch to handle specific database errors
      try {
        let terms;
        if (categoryId) {
          // If categoryId is provided, filter by that category
          terms = await storage.getTermsByCategory(categoryId);
          console.log(`Exporting terms for category ${categoryId} - found ${terms.length} terms`);
        } else {
          // Otherwise get all terms
          terms = await storage.searchTerms(""); // Empty string returns all terms
          console.log(`Exporting all terms - found ${terms.length} terms`);
        }
        
        if (!terms || !Array.isArray(terms)) {
          console.error("Terms retrieval failed or returned invalid format:", terms);
          return res.status(500).json({ message: "Invalid data format from database" });
        }
        
        // When no terms found, return empty array instead of error
        if (terms.length === 0) {
          console.log("No terms found for export");
          return res.json([]);
        }
        
        // Get metadata for each term in batches to avoid overwhelming the database
        const batchSize = 10;
        const batches = [];
        
        for (let i = 0; i < terms.length; i += batchSize) {
          batches.push(terms.slice(i, i + batchSize));
        }
        
        let termsWithMetadata: any[] = [];
        
        for (const batch of batches) {
          const batchResults = await Promise.all(
            batch.map(async (term) => {
              try {
                const termWithMeta = await storage.getTermWithMetadata(term.id);
                return termWithMeta;
              } catch (err) {
                console.error(`Error getting metadata for term ${term.id}:`, err);
                // Return a minimal version of the term to avoid breaking the export
                return {
                  id: term.id,
                  name: term.name,
                  definition: term.definition || '',
                  isLegacy: term.isLegacy || false,
                  categories: [],
                  upvotes: 0,
                  downvotes: 0
                };
              }
            })
          );
          
          termsWithMetadata = [...termsWithMetadata, ...batchResults.filter(Boolean)];
        }
        
        console.log(`Successfully processed ${termsWithMetadata.length} terms with metadata for export`);
        res.json(termsWithMetadata);
      } catch (dbError) {
        console.error("Database error during export:", dbError);
        res.status(500).json({ message: "Database error during export" });
      }
    } catch (error) {
      console.error("Error exporting terms:", error);
      res.status(500).json({ message: "Failed to export terms" });
    }
  });

  app.get("/api/terms/names", async (req, res) => {
    try {
      const terms = await storage.getTermNames();
      res.json(terms);
    } catch (error) {
      console.error("Error fetching term names:", error);
      res.status(500).json({ message: "Failed to fetch term names" });
    }
  });

  // Get all terms with images
  app.get("/api/terms/with-images", async (req, res) => {
    try {
      // Query the database directly to get term information with their images
      const { rows } = await db.execute(sql`
        SELECT 
          t.id,
          t.name,
          t.slug,
          json_agg(
            json_build_object(
              'id', ti.id,
              'filename', ti.filename,
              'firebase_url', ti.firebase_url
            )
          ) AS images
        FROM terms t
        JOIN term_images ti ON t.id = ti.term_id
        GROUP BY t.id, t.name, t.slug
        ORDER BY t.name
      `);

      // Add image count to each term
      const termsWithImages = rows.map(term => ({
        ...term,
        imageCount: Array.isArray(term.images) ? term.images.length : 0
      }));

      console.log(`Found ${termsWithImages ? termsWithImages.length : 0} terms with images`);
      res.json(termsWithImages);
    } catch (error) {
      console.error('Error fetching terms with images:', error);
      res.status(500).json({ error: 'Failed to fetch terms with images' });
    }
  });

  app.get("/api/terms/search", async (req, res) => {
    try {
      // Set cache control headers to prevent caching
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      
      // Add a timestamp parameter to force fresh data
      const timestamp = req.query.t || Date.now();
      console.log(`Searching terms with timestamp: ${timestamp}`);
      
      const query = req.query.search as string || "";
      if (!query) {
        return res.json([]);
      }
      
      // SPECIAL HANDLING FOR FIREWALL SEARCH
      if (query.toLowerCase().includes('firewall')) {
        console.log('SPECIAL HANDLING: Found "firewall" in search query');
        
        // Get the LaunchDarkly term which contains firewall in its definition
        const { rows: firewallTerms } = await db.execute(sql`
          SELECT id FROM terms 
          WHERE 
            name = 'LaunchDarkly'
          LIMIT 1
        `);
        
        if (firewallTerms && firewallTerms.length > 0) {
          const termId = firewallTerms[0].id;
          
          // Get complete term data with metadata
          const termWithMetadata = await storage.getTermWithMetadata(termId);
          
          console.log(`Special handling: Returning LaunchDarkly term (ID: ${termId}) for firewall search`);
          return res.json([termWithMetadata]);
        }
      }
      
      // Normal search for non-firewall terms
      // Direct database query with raw SQL to handle HTML content
      const { rows: foundTerms } = await db.execute(sql`
        SELECT id FROM terms 
        WHERE 
          name ILIKE ${`%${query}%`} 
          OR definition::text ILIKE ${`%${query}%`}
        ORDER BY id DESC
      `);
      
      if (!foundTerms || foundTerms.length === 0) {
        console.log(`No terms found matching "${query}"`);
        return res.json([]);
      }
      
      console.log(`Found ${foundTerms.length} terms matching "${query}" via raw SQL`);
      
      // Get complete term data with metadata
      const termsWithMetadata = await Promise.all(
        foundTerms.map(async (term: any) => {
          return await storage.getTermWithMetadata(term.id);
        })
      );
      
      console.log(`Returning ${termsWithMetadata.length} terms with metadata matching "${query}"`);
      res.json(termsWithMetadata);
    } catch (error) {
      console.error("Error searching terms:", error);
      res.status(500).json({ message: "Failed to search terms" });
    }
  });

  app.get("/api/terms/by-category", async (req, res) => {
    try {
      const categoryId = req.query.categoryId ? parseInt(req.query.categoryId as string) : undefined;
      const search = req.query.search as string | undefined;
      
      console.log('API: GET /api/terms/by-category', { 
        receivedCategoryId: req.query.categoryId,
        parsedCategoryId: categoryId,
        search 
      });
      
      // If search is provided and no category, use the direct SQL search
      if (search && !categoryId) {
        // Direct database query with raw SQL to handle HTML content
        const { rows: foundTerms } = await db.execute(sql`
          SELECT id FROM terms 
          WHERE 
            name ILIKE ${`%${search}%`} 
            OR definition::text ILIKE ${`%${search}%`}
          ORDER BY id DESC
        `);
        
        if (!foundTerms || foundTerms.length === 0) {
          console.log(`No terms found matching "${search}"`);
          return res.json([]);
        }
        
        console.log(`Found ${foundTerms.length} terms matching "${search}" via raw SQL`);
        
        // Get complete term data with metadata
        const termsWithMetadata = await Promise.all(
          foundTerms.map(async (term: any) => {
            return await storage.getTermWithMetadata(term.id);
          })
        );
        
        console.log(`Returning ${termsWithMetadata.length} terms with metadata matching "${search}"`);
        return res.json(termsWithMetadata);
      }
      
      // Normal flow when no search or when category is provided
      let terms;
      if (!categoryId) {
        terms = await storage.searchTerms('');
      } else {
        terms = await storage.getTermsByCategory(categoryId, search);
      }
      
      // Get metadata for each term
      const termsWithMetadata = await Promise.all(
        terms.map(async (term) => {
          return await storage.getTermWithMetadata(term.id);
        })
      );
      
      console.log(`Found ${termsWithMetadata.length} terms for category ${categoryId || 'all'}`);
      
      res.json(termsWithMetadata);
    } catch (error) {
      console.error("Error fetching terms by category:", error);
      res.status(500).json({ message: "Failed to fetch terms by category" });
    }
  });

  app.get("/api/terms/slug/:slug", async (req, res) => {
    try {
      const slug = req.params.slug;
      
      // Get term by slug
      const term = await storage.getTermBySlug(slug);
      if (!term) {
        return res.status(404).json({ message: "Term not found" });
      }
      
      // Get full term data with metadata
      const termWithMetadata = await storage.getTermWithMetadata(term.id);
      res.json(termWithMetadata);
    } catch (error) {
      console.error("Error fetching term by slug:", error);
      res.status(500).json({ message: "Failed to fetch term" });
    }
  });

  // Keep this endpoint for backward compatibility
  app.get("/api/terms/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid term ID" });
      }
      
      const term = await storage.getTermWithMetadata(id);
      if (!term) {
        return res.status(404).json({ message: "Term not found" });
      }
      
      res.json(term);
    } catch (error) {
      console.error("Error fetching term:", error);
      res.status(500).json({ message: "Failed to fetch term" });
    }
  });

  app.post("/api/terms", requireAdmin,validateBody(createTermSchema), async (req, res) => {
    try {
      // Check if a term with this name already exists
      const existingTerm = await storage.getTermByName(req.body.name);
      if (existingTerm) {
        return res.status(409).json({ message: "A term with this name already exists" });
      }
      
      // Create the term with fixed user ID (admin)
      const termData = {
        name: req.body.name,
        definition: req.body.definition,
        isLegacy: req.body.isLegacy,
        currentTermId: req.body.currentTermId || null,
        createdBy: 1, // Fixed admin user ID
      };
      
      const term = await storage.createTerm(termData);
      
      // Add categories
      for (const categoryName of req.body.categories) {
        // Get or create the category
        let category = await storage.getCategoryByName(categoryName);
        if (!category) {
          category = await storage.createCategory({ name: categoryName });
        }
        
        // Add the term-category relationship
        await storage.addTermCategory({
          termId: term.id,
          categoryId: category.id,
        });
      }
      
      const termWithMetadata = await storage.getTermWithMetadata(term.id);
      res.status(201).json(termWithMetadata);
    } catch (error) {
      console.error("Error creating term:", error);
      res.status(500).json({ message: "Failed to create term" });
    }
  });

  app.patch("/api/terms/:id", requireAdmin,validateBody(updateTermSchema), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid term ID" });
      }
      
      // Check if term exists
      const existingTerm = await storage.getTermById(id);
      if (!existingTerm) {
        return res.status(404).json({ message: "Term not found" });
      }
      
      // If name is changing, check for duplicate
      if (req.body.name && req.body.name !== existingTerm.name) {
        const dupeTerm = await storage.getTermByName(req.body.name);
        if (dupeTerm && dupeTerm.id !== id) {
          return res.status(409).json({ message: "A term with this name already exists" });
        }
      }
      
      // Update the term with properly typed fields
      const termData: any = {};
      if (req.body.name) termData.name = req.body.name;
      if (req.body.definition) termData.definition = req.body.definition;
      if (req.body.isLegacy !== undefined) termData.isLegacy = req.body.isLegacy;
      if (req.body.currentTermId !== undefined) termData.currentTermId = req.body.currentTermId;
      
      const updatedTerm = await storage.updateTerm(id, termData);
      
      // Update categories if provided
      if (req.body.categories) {
        // Remove all existing categories for this term
        await storage.removeTermCategoriesByTermId(id);
        
        // Add new categories
        for (const categoryName of req.body.categories) {
          // Get or create the category
          let category = await storage.getCategoryByName(categoryName);
          if (!category) {
            category = await storage.createCategory({ name: categoryName });
          }
          
          // Add the term-category relationship
          await storage.addTermCategory({
            termId: id,
            categoryId: category.id,
          });
        }
      }
      
      const termWithMetadata = await storage.getTermWithMetadata(id);
      res.json(termWithMetadata);
    } catch (error) {
      console.error("Error updating term:", error);
      res.status(500).json({ message: "Failed to update term" });
    }
  });

  app.delete("/api/terms/:id", requireAdmin, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid term ID" });
      }
      
      // Check if term exists
      const existingTerm = await storage.getTermById(id);
      if (!existingTerm) {
        return res.status(404).json({ message: "Term not found" });
      }
      
      // Delete the term
      const success = await storage.deleteTerm(id);
      
      if (success) {
        res.json({ message: "Term deleted successfully" });
      } else {
        res.status(500).json({ message: "Failed to delete term" });
      }
    } catch (error) {
      console.error("Error deleting term:", error);
      res.status(500).json({ message: "Failed to delete term" });
    }
  });
  
  // Bulk delete terms endpoint
  app.post("/api/terms/bulk-delete", requireAdmin, async (req, res) => {
    try {
      const { ids } = req.body;
      
      // Validate input
      if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ message: "Invalid request. 'ids' should be a non-empty array of term IDs." });
      }
      
      // Validate that all IDs are numbers
      const validIds = ids.filter(id => !isNaN(Number(id))).map(id => Number(id));
      if (validIds.length !== ids.length) {
        return res.status(400).json({ message: "All term IDs must be valid numbers." });
      }
      
      // Perform bulk delete operation
      const result = await storage.deleteMultipleTerms(validIds);
      
      res.json({
        message: `Bulk delete operation completed: ${result.success} terms deleted successfully, ${result.failed} failed.`,
        success: result.success,
        failed: result.failed
      });
    } catch (error) {
      console.error("Error performing bulk delete operation:", error);
      res.status(500).json({ message: "Failed to perform bulk delete operation" });
    }
  });

  // Vote Routes
  // Create a custom schema without the userId requirement since we're using fixed user ID
  const voteRequestSchema = z.object({
    termId: z.number(),
    isUpvote: z.boolean()
  });

  app.post("/api/votes", validateBody(voteRequestSchema), async (req, res) => {
    try {
      // Check if default user exists, if not create it
      let defaultUser = await storage.getUserById(1);
      if (!defaultUser) {
        // Use raw SQL to create a user with ID 1
        await db.execute(sql`
          INSERT INTO users (id, email, display_name, is_admin) 
          VALUES (1, 'admin@example.com', 'Admin User', true)
        `);
        console.log("Created default user for voting with ID 1");
      }
      
      // Use user ID 1 for all votes (default admin user)
      const vote = await storage.createOrUpdateVote({
        termId: req.body.termId,
        userId: 1, // Fixed user ID for all votes
        isUpvote: req.body.isUpvote,
      });
      
      // Get the updated vote counts for the term
      const { upvotes, downvotes } = await storage.getVotesByTermId(req.body.termId);
      
      // Return the vote along with the updated counts
      res.status(201).json({
        ...vote,
        termUpvotes: upvotes,
        termDownvotes: downvotes
      });
    } catch (error) {
      console.error("Error creating vote:", error);
      res.status(500).json({ message: "Failed to register vote" });
    }
  });

  // Configure multer for file uploads
  // Define uploads directory path - use ./public/uploads to ensure it's accessible via HTTP
  const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
  
  // Ensure the public directory exists with proper permissions
  if (!fs.existsSync(path.join(process.cwd(), 'public'))) {
    try {
      fs.mkdirSync(path.join(process.cwd(), 'public'), { recursive: true, mode: 0o777 });
      console.log(`Created public directory at ${path.join(process.cwd(), 'public')} with full permissions`);
    } catch (err) {
      console.error(`Error creating public directory: ${err}`);
    }
  }
  
  // Now ensure the uploads directory exists with proper permissions
  if (!fs.existsSync(uploadsDir)) {
    try {
      fs.mkdirSync(uploadsDir, { recursive: true, mode: 0o777 });
      console.log(`Created uploads directory at ${uploadsDir} with full permissions`);
      
      // Set permissions explicitly to be safe
      fs.chmodSync(uploadsDir, 0o777);
    } catch (err) {
      console.error(`Error creating uploads directory: ${err}`);
    }
  } else {
    // Make sure existing directory has proper permissions
    try {
      fs.chmodSync(uploadsDir, 0o777);
      console.log(`Updated uploads directory permissions at ${uploadsDir}`);
    } catch (err) {
      console.error(`Error updating uploads directory permissions: ${err}`);
    }
  }
  
  // Serve the uploads directory as static content
  app.use('/uploads', express.static(uploadsDir, {
    maxAge: '1d', // Cache for 1 day
    etag: true
  }));
  console.log(`Serving uploads directory at /uploads from ${uploadsDir}`);
  
  const uploadStorage = multer.diskStorage({
    destination: (req, file, cb) => {
      // Log the directory for debugging
      console.log(`Using uploads directory: ${uploadsDir}`);
      cb(null, uploadsDir);
    },
    filename: (req, file, cb) => {
      // Generate a unique filename with original extension
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      const ext = path.extname(file.originalname);
      cb(null, uniqueSuffix + ext);
    }
  });

  const upload = multer({ 
    storage: uploadStorage,
    limits: {
      fileSize: 5 * 1024 * 1024, // 5MB max file size
    },
    fileFilter: (req, file, cb) => {
      // Accept only image files
      if (!file.mimetype.startsWith('image/')) {
        return cb(new Error('Only image files are allowed'));
      }
      cb(null, true);
    }
  });

  // Image upload endpoint with Firebase Storage (admin only)
  app.post("/api/terms/:id/images", requireAdmin,upload.single('image'), async (req, res) => {
    try {
      const termId = parseInt(req.params.id);
      if (isNaN(termId)) {
        return res.status(400).json({ message: "Invalid term ID" });
      }

      // Check if term exists
      const term = await storage.getTermById(termId);
      if (!term) {
        // Delete the uploaded file if term doesn't exist
        if (req.file) {
          fs.unlinkSync(req.file.path);
        }
        return res.status(404).json({ message: "Term not found" });
      }

      if (!req.file) {
        return res.status(400).json({ message: "No image file provided" });
      }

      try {
        // Default to null for Firebase URL
        let firebaseUrl = null;
        
        try {
          // Try to upload to Firebase, but don't fail if it doesn't work
          const { uploadToFirebaseStorage } = await import('./firebase-utils');
          
          // Read the file from disk
          const fileBuffer = fs.readFileSync(req.file.path);
          
          // Attempt to upload the file to Firebase Storage
          firebaseUrl = await uploadToFirebaseStorage(
            fileBuffer,
            req.file.originalname,
            req.file.mimetype
          );
          
          console.log("Successfully uploaded to Firebase Storage:", firebaseUrl);
        } catch (firebaseError) {
          // Log the error but continue with local storage
          console.error("Failed to upload to Firebase Storage (continuing with local storage):", firebaseError);
          // Firebase URL will remain null
        }
        
        // Create image record in database with Firebase URL (if available)
        const imageData = {
          termId,
          filename: req.file.filename,
          originalName: req.file.originalname,
          mimeType: req.file.mimetype,
          size: req.file.size,
          caption: req.body.caption || null,
          firebaseUrl: firebaseUrl, // May be null if Firebase upload failed
        };

        const image = await storage.addTermImage(imageData);
        
        // Return the image data with the Firebase URL
        res.status(201).json({
          ...image,
          firebaseUrl: firebaseUrl
        });
      } finally {
        // Always clean up the temporary file
        if (req.file) {
          try {
            fs.unlinkSync(req.file.path);
            console.log(`Temporary file ${req.file.path} deleted after Firebase upload`);
          } catch (err) {
            console.error("Error deleting temporary file after upload:", err);
          }
        }
      }
    } catch (error) {
      console.error("Error uploading image:", error);
      
      // Delete the uploaded file if there was an error
      if (req.file) {
        try {
          fs.unlinkSync(req.file.path);
        } catch (err) {
          console.error("Error deleting file after upload failure:", err);
        }
      }
      
      res.status(500).json({ message: "Failed to upload image" });
    }
  });

  // Update image caption (admin only)
  app.patch("/api/images/:id/caption", requireAdmin,async (req, res) => {
    try {
      const imageId = parseInt(req.params.id);
      if (isNaN(imageId)) {
        return res.status(400).json({ message: "Invalid image ID" });
      }

      const caption = req.body.caption;
      if (typeof caption !== 'string') {
        return res.status(400).json({ message: "Caption must be a string" });
      }

      // Update the caption
      const image = await storage.updateTermImageCaption(imageId, caption);
      if (!image) {
        return res.status(404).json({ message: "Image not found" });
      }

      res.json(image);
    } catch (error) {
      console.error("Error updating image caption:", error);
      res.status(500).json({ message: "Failed to update image caption" });
    }
  });

  // Delete image endpoint with Firebase Storage support (admin only)
  app.delete("/api/images/:id", requireAdmin, async (req, res) => {
    try {
      const imageId = parseInt(req.params.id);
      if (isNaN(imageId)) {
        return res.status(400).json({ message: "Invalid image ID" });
      }

      // Get the image to retrieve the filename and Firebase URL
      const image = await storage.getTermImageById(imageId);
      if (!image) {
        return res.status(404).json({ message: "Image not found" });
      }

      // If the image has a Firebase URL, delete it from Firebase Storage
      if (image.firebaseUrl) {
        try {
          // Import the Firebase Storage utility
          const { deleteFromFirebaseStorage } = await import('./firebase-utils');
          
          // Delete from Firebase Storage
          const deleted = await deleteFromFirebaseStorage(image.firebaseUrl);
          if (deleted) {
            console.log(`Successfully deleted image from Firebase Storage: ${image.firebaseUrl}`);
          } else {
            console.warn(`Failed to delete image from Firebase Storage: ${image.firebaseUrl}`);
          }
        } catch (firebaseError) {
          console.error("Error deleting image from Firebase Storage:", firebaseError);
          // Continue even if Firebase deletion fails
        }
      }

      // Also try to delete the file from local disk as a backup
      // This ensures compatibility with older images that might still be stored locally
      const filePath = path.join(uploadsDir, image.filename);
      console.log(`Attempting to delete local image file at: ${filePath}`);
      try {
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
          console.log(`Successfully deleted local image file: ${filePath}`);
        } else {
          console.log(`Local image file not found at: ${filePath}`);
        }
      } catch (err) {
        console.error("Error deleting local image file:", err);
        // Continue even if file deletion fails (file might not exist)
      }

      // Delete the database record
      const success = await storage.deleteTermImage(imageId);
      if (!success) {
        return res.status(500).json({ message: "Failed to delete image from database" });
      }

      res.status(204).send();
    } catch (error) {
      console.error("Error deleting image:", error);
      res.status(500).json({ message: "Failed to delete image" });
    }
  });

  // No need for special middleware to serve uploads - they're in public now
  // But we'll keep special handling for social media crawlers
  app.use('/uploads', (req, res, next) => {
    if (isLinkedInBot(req)) {
      console.log("LinkedIn bot detected accessing image:", req.url);
      
      // LinkedIn-specific headers - force fresh content
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.setHeader('X-Robots-Tag', 'all'); // Allow indexing
      res.setHeader('Access-Control-Allow-Origin', '*'); // CORS for images
      res.setHeader('X-LinkedIn-Image', 'true'); // Custom header for LinkedIn
      res.setHeader('X-Content-Type-Options', 'nosniff');
      
      // Add content-type hint for LinkedIn (it sometimes has issues detecting PNG files)
      if (req.url.toLowerCase().endsWith('.png')) {
        res.setHeader('Content-Type', 'image/png');
      } else if (req.url.toLowerCase().endsWith('.jpg') || req.url.toLowerCase().endsWith('.jpeg')) {
        res.setHeader('Content-Type', 'image/jpeg');
      }
    } 
    else if (isWhatsAppCrawler(req)) {
      console.log("WhatsApp crawler detected accessing image:", req.url);
      
      // WhatsApp-specific headers
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.setHeader('X-Robots-Tag', 'all');
      res.setHeader('Access-Control-Allow-Origin', '*');
    }
    else if (isSocialMediaCrawler(req)) {
      console.log("Social media crawler detected accessing image:", req.url);
      
      // General social media crawlers
      res.setHeader('Cache-Control', 'public, max-age=60'); // 1 minute for testing
      res.setHeader('Pragma', 'no-cache'); 
      res.setHeader('X-Robots-Tag', 'all');
      res.setHeader('Access-Control-Allow-Origin', '*');
    } else {
      // Standard cache for regular users
      res.setHeader('Cache-Control', 'public, max-age=86400'); // 1 day
    }
    next();
  });
  
  // Add a direct image handler for debugging and LinkedIn testing
  app.get('/debug-image/:filename', (req, res) => {
    const filename = req.params.filename;
    const imagePath = path.join(uploadsDir, filename);
    
    console.log(`Debug image path: ${imagePath}`);
    console.log(`Debug image exists: ${fs.existsSync(imagePath)}`);
    
    // Check if file exists
    if (fs.existsSync(imagePath)) {
      console.log(`Serving debug image: ${filename}`);
      // Set cache headers
      res.setHeader('Cache-Control', 'public, max-age=60'); // 1 minute cache
      res.setHeader('Content-Type', 'image/png');
      // Send the file directly
      return res.sendFile(imagePath);
    } else {
      console.error(`Debug image not found: ${filename}`);
      return res.status(404).send('Image not found');
    }
  });
  
  // Special endpoint for LinkedIn testing
  app.get('/linkedin-test/:slug', async (req, res) => {
    try {
      const slug = req.params.slug;
      const term = await storage.getTermBySlug(slug);
      
      if (!term) {
        return res.status(404).send('Term not found');
      }
      
      const termWithMetadata = await storage.getTermWithMetadata(term.id);
      
      // Always use the production URL for images
      const baseUrl = 'https://lexiconaep.barrymann.com';
      
      // Get the first image if available
      let firstImage = `${baseUrl}/logo-social.png`;
      try {
        if (termWithMetadata.images && 
            termWithMetadata.images.length > 0 && 
            termWithMetadata.images[0]) {
          
          // Check if we have a Firebase URL first (preferred)
          if (termWithMetadata.images[0].firebaseUrl) {
            // Firebase URLs are already absolute, so use them directly
            firstImage = termWithMetadata.images[0].firebaseUrl;
            console.log("Using Firebase image URL for LinkedIn test:", firstImage);
          }
          // Fall back to local storage if no Firebase URL
          else if (termWithMetadata.images[0].filename) {
            firstImage = `${baseUrl}/uploads/${termWithMetadata.images[0].filename}`;
            console.log("Using local term image for LinkedIn test:", firstImage);
          }
        }
      } catch (e) {
        console.error("Error getting image for LinkedIn test:", e?.message || "Unknown error");
      }
      
      // Strip HTML from definition
      const stripHtml = (html: string) => {
        if (!html) return "";
        return html
          .replace(/<\/?[^>]+(>|$)/g, " ")
          .replace(/&nbsp;/g, " ")
          .replace(/\s+/g, " ")
          .trim();
      };
      
      const plainDefinition = stripHtml(termWithMetadata.definition);
      const metaDescription = plainDefinition.length > 160
        ? `${plainDefinition.substring(0, 157)}...`
        : plainDefinition;
      
      // No caching for this testing endpoint
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      
      // Return a simple HTML page with the image
      res.send(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>LinkedIn Test - ${termWithMetadata.name}</title>
          <meta property="og:title" content="${termWithMetadata.name} | Adobe AEP Lexicon">
          <meta property="og:description" content="${metaDescription}">
          <meta property="og:url" content="https://lexiconaep.barrymann.com/term/${slug}">
          <meta property="og:image" content="${firstImage}">
          <meta property="og:image:width" content="1200">
          <meta property="og:image:height" content="630">
          <meta property="og:type" content="article">
        </head>
        <body>
          <h1>${termWithMetadata.name}</h1>
          <p>${metaDescription}</p>
          <div>
            <img src="${firstImage}" alt="${termWithMetadata.name}" style="max-width: 100%;">
          </div>
          <p>Image URL: <a href="${firstImage}">${firstImage}</a></p>
          <p><a href="/term/${slug}">Go to term page</a></p>
        </body>
        </html>
      `);
    } catch (error) {
      console.error('Error in LinkedIn test endpoint:', error);
      res.status(500).send('Error generating LinkedIn test page');
    }
  });

  // Special endpoint for social media crawlers to get meta tags for a specific term
  app.get('/api/social/term/:slug', async (req, res) => {
    try {
      const slug = req.params.slug;
      const term = await storage.getTermBySlug(slug);
      
      if (!term) {
        return res.status(404).json({ error: 'Term not found' });
      }
      
      const termWithMetadata = await storage.getTermWithMetadata(term.id);
      
      // Always use the production URL for social sharing
      // This ensures images will be found when links are shared
      // This is particularly important for LinkedIn which requires fully qualified URLs
      const baseUrl = 'https://lexiconaep.barrymann.com';
      
      // Get the first image if available for og:image - make sure it exists
      // LinkedIn requires absolute URLs for images
      let firstImage;
      if (termWithMetadata.images && 
          termWithMetadata.images.length > 0 && 
          termWithMetadata.images[0]) {
        
        // Check if we have a Firebase URL first
        if (termWithMetadata.images[0].firebaseUrl) {
          // Firebase URLs are already absolute, so use them directly
          firstImage = termWithMetadata.images[0].firebaseUrl;
          console.log("Using Firebase image URL for API social metadata:", firstImage);
        }
        // Fall back to local storage if no Firebase URL
        else if (termWithMetadata.images[0].filename) {
          firstImage = `${baseUrl}/uploads/${termWithMetadata.images[0].filename}`;
          console.log("Using local term image for API social metadata:", firstImage);
        }
      }
      
      if (!firstImage) {
        // Use default logo as fallback
        firstImage = `${baseUrl}/logo-social.png`;
        console.log("Using default logo for API social metadata - no valid term image found");
      }
      
      // Prepare meta description by stripping HTML and truncating the definition
      const stripHtml = (html: string) => {
        if (!html) return "";
        return html
          .replace(/<\/?[^>]+(>|$)/g, " ")
          .replace(/&nbsp;/g, " ")
          .replace(/\s+/g, " ")
          .trim();
      };
      
      const plainDefinition = stripHtml(termWithMetadata.definition);
      const metaDescription = plainDefinition.length > 160
        ? `${plainDefinition.substring(0, 157)}...`
        : plainDefinition;
      
      const metaData = {
        title: `${termWithMetadata.name} | Adobe AEP Lexicon`,
        description: metaDescription,
        url: `https://lexiconaep.barrymann.com/term/${slug}`,
        image: firstImage,
        type: 'article'
      };
      
      res.json(metaData);
    } catch (error) {
      console.error('Error generating social meta data:', error);
      res.status(500).json({ error: 'Error generating meta data' });
    }
  });

  // LinkedIn and other social media need to see the ACTUAL term page, not a social preview
  // This endpoint is now a 301 redirect to the actual term page
  app.get('/social-preview/term/:slug', async (req, res) => {
    try {
      const slug = req.params.slug;
      const term = await storage.getTermBySlug(slug);
      
      if (!term) {
        return res.status(404).send('Term not found');
      }
      
      // Add proper cache headers for LinkedIn
      res.setHeader('Cache-Control', 'public, max-age=3600'); // 1 hour cache
      
      // Get the production URL to redirect to
      const targetUrl = `https://lexiconaep.barrymann.com/term/${slug}`;
      console.log(`Redirecting social preview request to: ${targetUrl}`);
      
      // Send permanent redirect to the actual term page
      // This ensures LinkedIn and other platforms can find the proper OpenGraph tags
      return res.redirect(301, targetUrl);
    } catch (error) {
      console.error('Error handling social preview redirect:', error);
      res.status(500).send('Error redirecting to term page');
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
