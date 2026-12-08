from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    Numeric,
    DateTime,
    ForeignKey,
    Float,
    Boolean,
    LargeBinary,
    UniqueConstraint,
    CheckConstraint,
    Index,
)
from sqlalchemy.sql import func
from sqlalchemy.orm import deferred, relationship

from app.database import Base


class User(Base):
    __tablename__ = "users"

    user_id = Column(Integer, primary_key=True, index=True)
    email = Column(Text, unique=True, nullable=False, index=True)
    name = Column(Text, nullable=False)
    password_hash = Column(Text, nullable=False)
    phone_num = Column(Text, nullable=True)
    city = Column(Text, nullable=True)
    role = Column(Text, nullable=False)  # 'client' or 'lawyer'
    is_active = Column(Boolean, default=True)
    profile_image_url = Column(Text, nullable=True)
    avatar_data = deferred(Column(LargeBinary, nullable=True))  # profile photo, stored in the database
    avatar_mime = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    lawyer_profile = relationship("LawyerProfile", back_populates="user", uselist=False)
    documents = relationship("Document", back_populates="user")
    complaints = relationship("Complaint", back_populates="user")
    qa_interactions = relationship("QAInteraction", back_populates="user")
    ratings_given = relationship("RatingReview", back_populates="user")
    cases = relationship("Case", back_populates="user")
    requests = relationship("Request", back_populates="user")
    appointments = relationship("Appointment", back_populates="user")
    sent_messages = relationship("Message", back_populates="sender", foreign_keys="Message.sender_id")
    conversation_participants = relationship("ConversationParticipant", back_populates="user")


class LawyerProfile(Base):
    __tablename__ = "lawyer_profiles"

    lawyer_id = Column(Integer, ForeignKey("users.user_id"), primary_key=True)
    specialization = Column(Text, nullable=False)
    bio_data = Column(Text, nullable=True)
    verification_status = Column(Text, nullable=False, default="pending")
    years_of_experience = Column(Integer, nullable=True)
    office_address = Column(Text, nullable=True)
    consultation_fee = Column(Numeric, nullable=True)
    city = Column(Text, nullable=True)
    languages = Column(Text, nullable=True)
    bar_council_number = Column(Text, nullable=True)
    law_school = Column(Text, nullable=True)
    grad_year = Column(Integer, nullable=True)
    degree_type = Column(Text, nullable=True)
    average_rating = Column(Float, nullable=True, default=0.0)
    review_count = Column(Integer, nullable=False, default=0)

    # licence verification (Lahore High Court + Punjab Bar Council)
    lhc_license_number = Column(Text, nullable=True, index=True)
    pbc_license_number = Column(Text, nullable=True, index=True)
    lhc_license_file = Column(Text, nullable=True)
    pbc_license_file = Column(Text, nullable=True)  # original file name
    lhc_license_data = deferred(Column(LargeBinary, nullable=True))  # the uploaded card images, stored in the database
    pbc_license_data = deferred(Column(LargeBinary, nullable=True))
    license_check = Column(Text, nullable=True)  # JSON list of automatic checks
    verification_note = Column(Text, nullable=True)
    verified_at = Column(DateTime(timezone=True), nullable=True)
    verified_by = Column(Integer, nullable=True)

    user = relationship("User", back_populates="lawyer_profile")
    assignments = relationship("CaseAssignment", back_populates="lawyer_profile", cascade="all, delete-orphan")
    requests = relationship("Request", back_populates="lawyer_profile", cascade="all, delete-orphan")
    appointments = relationship("Appointment", back_populates="lawyer")
    reviews = relationship("RatingReview", back_populates="lawyer_profile", foreign_keys="RatingReview.lawyer_id")


class LegalSource(Base):
    __tablename__ = "legal_sources"

    source_id = Column(Integer, primary_key=True, index=True)
    title = Column(Text, nullable=False)
    jurisdiction = Column(Text, nullable=True)
    citation_ref = Column(Text, nullable=True)

    qa_citations = relationship("QACitation", back_populates="source")


class LegalInstitution(Base):
    __tablename__ = "legal_institutions"

    inst_id = Column(Integer, primary_key=True, index=True)
    osm_id = Column(Text, unique=True, nullable=True)
    name = Column(Text, nullable=True)
    amenity = Column(Text, nullable=True)
    office = Column(Text, nullable=True)
    type = Column(Text, nullable=True)
    address = Column(Text, nullable=True)
    jurisdiction = Column(Text, nullable=True)
    city = Column(Text, nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)


class DocumentTemplate(Base):
    __tablename__ = "document_templates"

    template_id = Column(Integer, primary_key=True, index=True)
    type = Column(Text, nullable=False)
    language = Column(Text, nullable=False, default="en")
    title = Column(Text, nullable=True)
    description = Column(Text, nullable=True)
    fields_schema = Column(Text, nullable=True)
    sample_content = Column(Text, nullable=True)

    documents = relationship("Document", back_populates="template")


class Document(Base):
    __tablename__ = "documents"

    doc_id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.user_id"), nullable=False)
    template_id = Column(Integer, ForeignKey("document_templates.template_id"), nullable=True)
    title = Column(Text, nullable=False)
    type = Column(Text, nullable=False)
    content = Column(Text, nullable=False)
    input_data = Column(Text, nullable=True)
    pdf_data = Column(LargeBinary, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    user = relationship("User", back_populates="documents")
    template = relationship("DocumentTemplate", back_populates="documents")
    analysis = relationship("DocAnalysis", back_populates="document", uselist=False)


class DocAnalysis(Base):
    __tablename__ = "doc_analysis"
    __table_args__ = (Index("ix_doc_analysis_user_file_hash", "user_id", "file_hash"),)

    analysis_id = Column(Integer, primary_key=True, index=True)
    doc_id = Column(Integer, ForeignKey("documents.doc_id"), nullable=True)
    user_id = Column(Integer, ForeignKey("users.user_id"), nullable=False)
    file_name = Column(Text, nullable=True)
    file_size = Column(Integer, nullable=True)
    file_hash = Column(String(64), nullable=True)
    file_data = deferred(Column(LargeBinary, nullable=True))  # the uploaded document itself
    content_type = Column(Text, nullable=True)
    output_language = Column(Text, nullable=False, default="en")
    status = Column(Text, nullable=False, default="pending")  # pending, processing, done, failed
    progress_stage = Column(Text, nullable=True)
    analysis_json = Column(Text, nullable=True)
    summary = Column(Text, nullable=True)
    risks = Column(Text, nullable=True)
    key_details = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    document = relationship("Document", back_populates="analysis")


class Complaint(Base):
    __tablename__ = "complaints"

    complaint_id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.user_id"), nullable=False)
    content = Column(Text, nullable=False)

    user = relationship("User", back_populates="complaints")


class QAInteraction(Base):
    __tablename__ = "qa_interactions"

    qa_id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.user_id"), nullable=False)
    question = Column(Text, nullable=False)
    answer = Column(Text, nullable=True)
    language = Column(Text, nullable=False, default="en")
    status = Column(Text, nullable=False, default="pending")
    session_id = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    user = relationship("User", back_populates="qa_interactions")
    citations = relationship("QACitation", back_populates="qa")


class QACitation(Base):
    __tablename__ = "qa_citations"

    citation_id = Column(Integer, primary_key=True, index=True)
    qa_id = Column(Integer, ForeignKey("qa_interactions.qa_id"), nullable=False)
    source_id = Column(Integer, ForeignKey("legal_sources.source_id"), nullable=True)
    snippet_text = Column(Text, nullable=True)
    source_title = Column(Text, nullable=True)
    citation_ref = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    qa = relationship("QAInteraction", back_populates="citations")
    source = relationship("LegalSource", back_populates="qa_citations")


class RatingReview(Base):
    __tablename__ = "rating_reviews"

    rating_id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.user_id"), nullable=False)
    lawyer_id = Column(Integer, ForeignKey("lawyer_profiles.lawyer_id"), nullable=False)
    stars = Column(Integer, nullable=False)
    comment = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    __table_args__ = (
        UniqueConstraint("user_id", "lawyer_id", name="uq_user_lawyer_review"),
    )

    user = relationship("User", back_populates="ratings_given")
    lawyer_profile = relationship("LawyerProfile", back_populates="reviews", foreign_keys=[lawyer_id])


class Case(Base):
    __tablename__ = "cases"

    case_id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.user_id"), nullable=False)
    title = Column(Text, nullable=False)
    description = Column(Text, nullable=False)
    law_domain = Column(Text, nullable=False)
    jurisdiction = Column(Text, nullable=True)
    status = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    user = relationship("User", back_populates="cases")
    assignments = relationship("CaseAssignment", back_populates="case")
    requests = relationship("Request", back_populates="case")
    messages = relationship("CaseMessage", back_populates="case")


class Request(Base):
    __tablename__ = "requests"

    request_id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.user_id"), nullable=False)
    case_id = Column(Integer, ForeignKey("cases.case_id"), nullable=False)
    lawyer_id = Column(Integer, ForeignKey("lawyer_profiles.lawyer_id"), nullable=False)
    status = Column(Text, nullable=False, default="pending")
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    case = relationship("Case", back_populates="requests")
    user = relationship("User", back_populates="requests")
    lawyer_profile = relationship("LawyerProfile", back_populates="requests")


class CaseAssignment(Base):
    __tablename__ = "case_assignments"

    assignment_id = Column(Integer, primary_key=True, index=True)
    case_id = Column(Integer, ForeignKey("cases.case_id"), nullable=False)
    lawyer_id = Column(Integer, ForeignKey("lawyer_profiles.lawyer_id"), nullable=False)
    status = Column(Text, nullable=False, default="active")
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    case = relationship("Case", back_populates="assignments")
    lawyer_profile = relationship("LawyerProfile", back_populates="assignments")


class Appointment(Base):
    __tablename__ = "appointments"

    appt_id = Column(Integer, primary_key=True, index=True)
    mode_of_comm = Column(Text, nullable=False)
    scheduled_at = Column(DateTime(timezone=True), nullable=False)
    status = Column(Text, nullable=False, default="pending")  # pending, accepted, rejected, cancelled
    notes = Column(Text, nullable=True)
    meeting_link = Column(Text, nullable=True)
    user_id = Column(Integer, ForeignKey("users.user_id"), nullable=False)
    lawyer_id = Column(Integer, ForeignKey("lawyer_profiles.lawyer_id"), nullable=False)

    user = relationship("User", back_populates="appointments")
    lawyer = relationship("LawyerProfile", back_populates="appointments")



class CaseMessage(Base):
    __tablename__ = "case_messages"

    message_id = Column(Integer, primary_key=True, index=True)
    case_id = Column(Integer, ForeignKey("cases.case_id"), nullable=False)
    sender_id = Column(Integer, ForeignKey("users.user_id"), nullable=False)
    content = Column(Text, nullable=False)
    is_read = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    case = relationship("Case", back_populates="messages")
    sender = relationship("User", foreign_keys=[sender_id])


class Conversation(Base):
    __tablename__ = "conversations"

    conv_id = Column(Integer, primary_key=True, index=True)
    title = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    participants = relationship("ConversationParticipant", back_populates="conversation", cascade="all, delete-orphan")
    messages = relationship("Message", back_populates="conversation", cascade="all, delete-orphan", order_by="Message.created_at")


class ConversationParticipant(Base):
    __tablename__ = "conversation_participants"

    id = Column(Integer, primary_key=True, index=True)
    conv_id = Column(Integer, ForeignKey("conversations.conv_id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.user_id"), nullable=False)

    __table_args__ = (
        UniqueConstraint("conv_id", "user_id", name="uq_conv_participant"),
        Index("ix_conv_participant_user_id", "user_id"),
    )

    conversation = relationship("Conversation", back_populates="participants")
    user = relationship("User", back_populates="conversation_participants")


class Message(Base):
    __tablename__ = "messages"

    message_id = Column(Integer, primary_key=True, index=True)
    conv_id = Column(Integer, ForeignKey("conversations.conv_id"), nullable=False)
    sender_id = Column(Integer, ForeignKey("users.user_id"), nullable=False)
    content = Column(Text, nullable=False)
    is_read = Column(Boolean, default=False, nullable=False)
    audio_data = deferred(Column(LargeBinary, nullable=True))  # voice message, stored in the database
    audio_mime = Column(Text, nullable=True)
    audio_seconds = Column(Integer, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    __table_args__ = (
        CheckConstraint("length(trim(content)) > 0", name="ck_message_content_not_blank"),
        Index("ix_message_conv_created", "conv_id", "created_at"),
    )

    conversation = relationship("Conversation", back_populates="messages")
    sender = relationship("User", back_populates="sent_messages", foreign_keys=[sender_id])


class RagBook(Base):
    """A law book (PDF) that has been read into the knowledge base."""

    __tablename__ = "rag_books"

    book_id = Column(Integer, primary_key=True, index=True)
    file_name = Column(Text, unique=True, nullable=False)
    file_hash = Column(String(64), nullable=False)
    act_name = Column(Text, nullable=False)
    short_name = Column(Text, nullable=False)
    unit_label = Column(Text, nullable=False, default="Section")  # Section | Article
    pages = Column(Integer, nullable=False, default=0)
    chunk_count = Column(Integer, nullable=False, default=0)
    embedding_model = Column(Text, nullable=True)
    ingested_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    chunks = relationship("RagChunk", back_populates="book", cascade="all, delete-orphan")


class RagChunk(Base):
    """One passage of a law book plus its embedding (the vector store lives in this table)."""

    __tablename__ = "rag_chunks"

    chunk_id = Column(Integer, primary_key=True, index=True)
    book_id = Column(Integer, ForeignKey("rag_books.book_id", ondelete="CASCADE"), nullable=False, index=True)
    ordinal = Column(Integer, nullable=False)
    section_no = Column(Text, nullable=True, index=True)
    section_title = Column(Text, nullable=True)
    chapter = Column(Text, nullable=True)
    page_start = Column(Integer, nullable=True)
    page_end = Column(Integer, nullable=True)
    part = Column(Integer, nullable=False, default=1)
    parts = Column(Integer, nullable=False, default=1)
    text = Column(Text, nullable=False)
    embedding = deferred(Column(LargeBinary, nullable=True))  # float32 vector, normalised

    book = relationship("RagBook", back_populates="chunks")


class RagAnswerCache(Base):
    """A good answer that was already written, so the same (or a very similar) question is answered instantly."""

    __tablename__ = "rag_answer_cache"

    cache_id = Column(Integer, primary_key=True, index=True)
    cache_key = Column(String(300), nullable=False, index=True)   # normalised question text
    language = Column(Text, nullable=False, default="en")
    question = Column(Text, nullable=False)
    question_embedding = deferred(Column(LargeBinary, nullable=True))
    response_json = Column(Text, nullable=False)                  # the complete response shown to the user
    version = Column(String(40), nullable=False, index=True)      # prompt version: old answers are ignored after a change
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)


class RagAlias(Base):
    """A plain-language way a person might describe a situation that a section deals with (the 'wording' index).

    kind = 'title' (the section's own title) or 'question' (a message an ordinary person might type, English / Roman
    Urdu / Urdu). Each alias has its own embedding, so a casual question lands on the right section."""

    __tablename__ = "rag_aliases"

    alias_id = Column(Integer, primary_key=True, index=True)
    book_id = Column(Integer, ForeignKey("rag_books.book_id", ondelete="CASCADE"), nullable=False, index=True)
    section_no = Column(Text, nullable=False, index=True)
    kind = Column(String(12), nullable=False, default="question")
    text = Column(Text, nullable=False)
    embedding = deferred(Column(LargeBinary, nullable=True))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
