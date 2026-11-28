import mongoose from 'mongoose';
const item = new mongoose.Schema({ productId:{type:String,required:true}, name:{type:String,required:true}, price:{type:Number,min:0,required:true}, quantity:{type:Number,min:1,required:true}, categoryId:String }, {_id:false});
export const Cart = mongoose.model('Cart', new mongoose.Schema({ userId:{type:String,unique:true,index:true}, items:[item] }, {timestamps:true}));
export const Order = mongoose.model('Order', new mongoose.Schema({ userId:{type:String,index:true,required:true}, items:[item], shippingAddress:{type:mongoose.Schema.Types.Mixed,required:true}, total:{type:Number,min:0,required:true}, status:{type:String,enum:['pagado','enviado','entregado','cancelado'],default:'pagado',index:true}, payment:{method:String,approved:Boolean}, idempotencyKey:{type:String}, cancelledAt:Date, inventoryReleasedAt:Date }, {timestamps:true}));
Order.schema.index({userId:1,createdAt:-1}); Order.schema.index({userId:1,idempotencyKey:1},{unique:true,sparse:true});
export const Review = mongoose.model('Review', new mongoose.Schema({userId:{type:String,required:true},productId:{type:String,required:true},rating:{type:Number,min:1,max:5,required:true},comment:{type:String,maxlength:1000,required:true}},{timestamps:true}));
Review.schema.index({userId:1,productId:1},{unique:true});
export const OutboxEvent = mongoose.model('OutboxEvent', new mongoose.Schema({ type:{type:String,required:true}, aggregateId:{type:String,required:true}, payload:{type:mongoose.Schema.Types.Mixed,required:true}, attempts:{type:Number,default:0}, availableAt:{type:Date,default:Date.now}, processedAt:Date, lastError:String },{timestamps:true}));
OutboxEvent.schema.index({processedAt:1,availableAt:1});
